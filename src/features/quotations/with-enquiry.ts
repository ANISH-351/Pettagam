import "server-only";
import type { EnquiryStatus, LostReason } from "@/generated/prisma/enums";
import { statusBefore } from "@/features/enquiries/queries";
import { isOpen, statusAfter } from "@/features/enquiries/status";
import { closeWithEnquiry, reopenWithEnquiry } from "@/features/follow-ups/with-enquiry";
import { diffFields, logActivity } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";

// The enquiry goes along with the quotation made from it (plans/06-quotations.md, Q3, defaults 22, 27
// and 28). Called inside the quotation's own transaction. A deleted enquiry is left alone.

type Lost = { lostReason: LostReason | null; lostNote: string | null };
const NOT_LOST: Lost = { lostReason: null, lostNote: null };

type Who = { companyId: string; userId: string; quotationId: string; enquiryId: string | null };

const load = (tx: ScopedTx, { enquiryId }: Who) =>
  enquiryId
    ? tx.enquiry.findUnique({
        where: { id: enquiryId, deletedAt: null },
        select: { id: true, name: true, status: true, lostReason: true, lostNote: true },
      })
    : null;

type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

/** Changes the status, with its follow-ups. The log remembers which quotation did it. */
async function move(tx: ScopedTx, who: Who, enquiry: Loaded, status: EnquiryStatus, lost = NOT_LOST): Promise<EnquiryStatus | null> {
  const { count } = await tx.enquiry.updateMany({
    where: { id: enquiry.id, status: enquiry.status, deletedAt: null },
    data: { status, ...lost },
  });
  if (count === 0) return null;
  await logActivity(tx, {
    companyId: who.companyId,
    userId: who.userId,
    entityType: "enquiry",
    entityId: enquiry.id,
    entityLabel: enquiry.name,
    action: "status",
    changes: diffFields(enquiry, { status, ...lost }, ["status", "lostReason", "lostNote"]),
    meta: { quotationId: who.quotationId },
  });
  return status;
}

/** Sent: a new enquiry has its price now. One that was given up is alive again. */
export async function enquirySent(tx: ScopedTx, who: Who): Promise<void> {
  const enquiry = await load(tx, who);
  if (enquiry && (enquiry.status === "NEW" || enquiry.status === "LOST")) await move(tx, who, enquiry, "QUOTED");
}

export async function enquiryWon(tx: ScopedTx, who: Who): Promise<EnquiryStatus | null> {
  const enquiry = await load(tx, who);
  if (!enquiry || !isOpen(enquiry.status)) return null;
  const status = await move(tx, who, enquiry, "WON");
  if (status) await closeWithEnquiry(tx, { ...who, enquiry });
  return status;
}

/** Lost with the same reason, unless another quotation for it can still be won. */
export async function enquiryLost(tx: ScopedTx, who: Who, lost: Lost): Promise<EnquiryStatus | null> {
  const enquiry = await load(tx, who);
  if (!enquiry || !isOpen(enquiry.status)) return null;
  const another = await tx.quotation.findFirst({
    where: { enquiryId: enquiry.id, id: { not: who.quotationId }, status: { in: ["DRAFT", "SENT"] } },
    select: { id: true },
  });
  if (another) return null;
  const status = await move(tx, who, enquiry, "LOST", lost);
  if (status) await closeWithEnquiry(tx, { ...who, enquiry });
  return status;
}

/**
 * The quotation is open again. A lost enquiry then can't stay lost. A won one goes back only if this
 * quotation had made it Won: another quotation, or a colleague by hand, may have won it.
 */
export async function enquiryReopened(tx: ScopedTx, who: Who): Promise<EnquiryStatus | null> {
  const enquiry = await load(tx, who);
  if (!enquiry || isOpen(enquiry.status)) return null;
  if (enquiry.status === "WON" && !(await closedBy(tx, enquiry.id, who.quotationId))) return null;
  const before = await statusBefore(tx, enquiry.id, enquiry.status);
  const status = statusAfter(enquiry.status, "BACK", before);
  if (!status || !(await move(tx, who, enquiry, status))) return null;
  await reopenWithEnquiry(tx, { ...who, enquiry });
  return status;
}

async function closedBy(tx: ScopedTx, enquiryId: string, quotationId: string): Promise<boolean> {
  const last = await tx.activityLog.findFirst({
    where: { entityType: "enquiry", entityId: enquiryId, action: "status" },
    select: { meta: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return (last?.meta as { quotationId?: unknown } | null | undefined)?.quotationId === quotationId;
}
