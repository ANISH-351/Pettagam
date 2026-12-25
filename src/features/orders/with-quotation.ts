import "server-only";
import type { EnquiryStatus } from "@/generated/prisma/enums";
import { closeWithQuotation } from "@/features/follow-ups/with-quotation";
import { quoteLabel } from "@/features/quotations/label";
import type { QuoteDetail } from "@/features/quotations/queries";
import { enquiryWon } from "@/features/quotations/with-enquiry";
import { logActivity } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";

// An order and the quotation it was made from (plans/07-orders.md, defaults 1 to 6 and 18). Every change
// that decides whether a quotation has an order goes through a change of the quotation itself, so two
// people can't make two orders from it, or open it again while a colleague makes one.

type Who = { companyId: string; userId: string };

const hasLiveOrder = async (tx: ScopedTx, quotationId: string, exceptId?: string): Promise<boolean> =>
  (await tx.order.count({ where: { quotationId, status: { not: "CANCELLED" }, id: { not: exceptId } } })) > 0;

/**
 * Takes the quotation for an order that is being made, and marks it as won with everything that follows
 * from that. Null when it isn't as the person saw it any more. Call it before anything else is read in the
 * transaction.
 */
export async function winForOrder(
  tx: ScopedTx,
  who: Who,
  quotation: QuoteDetail,
): Promise<{ closed: number; enquiry: EnquiryStatus | null } | null> {
  const { count } = await tx.quotation.updateMany({
    where: {
      id: quotation.id,
      status: quotation.status,
      currentRevision: quotation.currentRevision,
      updatedAt: quotation.updatedAt,
    },
    data: { status: "WON", closedAt: quotation.closedAt ?? new Date() },
  });
  if (count === 0 || (await hasLiveOrder(tx, quotation.id))) return null;
  if (quotation.status === "WON") return { closed: 0, enquiry: null }; // it was won before

  await logActivity(tx, {
    ...who,
    entityType: "quotation",
    entityId: quotation.id,
    entityLabel: quoteLabel(quotation),
    action: "status",
    changes: { status: [quotation.status, "WON"] },
  });
  const closed = await closeWithQuotation(tx, { ...who, quotation, customer: quotation.customer });
  const enquiry = await enquiryWon(tx, { ...who, quotationId: quotation.id, enquiryId: quotation.enquiryId });
  return { closed, enquiry };
}

/** A cancelled order may only live again while its quotation is still won and has no other order. */
export async function quotationIsFree(tx: ScopedTx, quotationId: string, orderId: string): Promise<boolean> {
  const { count } = await tx.quotation.updateMany({ where: { id: quotationId, status: "WON" }, data: { status: "WON" } });
  return count > 0 && !(await hasLiveOrder(tx, quotationId, orderId));
}
