import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { logActivities, type ActivityEntry, type Changes } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";

// Follow-ups that close and open together with their enquiry or quotation (plans/05-follow-ups.md,
// Q4 and default 13; plans/06-quotations.md, default 27). Called inside the transaction of that
// enquiry or quotation.

export type Who = { companyId: string; userId: string };

/** `label` is the name the history shows; `extra` goes into every entry. */
type Group = Who & { where: Prisma.FollowUpWhereInput; label: string; extra?: Changes };

export const followUpEntry =
  ({ companyId, userId, label }: Who & { label: string }) =>
  (id: string, rest: Pick<ActivityEntry, "action" | "changes">): ActivityEntry => ({
    companyId,
    userId,
    entityType: "followUp",
    entityId: id,
    entityLabel: label,
    ...rest,
  });

/**
 * Won or Lost: the open follow-ups close too. They get no reason (one closed by hand always has
 * one), which is how reopenTogether() finds them again.
 */
export async function closeTogether(tx: ScopedTx, { where, extra, ...who }: Group): Promise<number> {
  const open = await tx.followUp.findMany({ where: { ...where, status: "OPEN" }, select: { id: true } });
  if (open.length === 0) return 0;
  const { count } = await tx.followUp.updateMany({
    where: { id: { in: open.map(({ id }) => id) }, status: "OPEN" },
    data: { status: "CANCELLED", outcome: null, doneAt: new Date() },
  });
  const entry = followUpEntry(who);
  await logActivities(
    tx,
    open.map(({ id }) => entry(id, { action: "status", changes: { status: ["OPEN", "CANCELLED"], ...extra } })),
  );
  return count;
}

/** "Open again": the follow-ups that closed together come back, not those closed by hand. */
export async function reopenTogether(tx: ScopedTx, { where, extra, ...who }: Group): Promise<number> {
  const closed = await tx.followUp.findMany({
    where: { ...where, status: "CANCELLED", outcome: null },
    select: { id: true },
  });
  if (closed.length === 0) return 0;
  const { count } = await tx.followUp.updateMany({
    where: { id: { in: closed.map(({ id }) => id) }, status: "CANCELLED", outcome: null },
    data: { status: "OPEN", doneAt: null },
  });
  const entry = followUpEntry(who);
  await logActivities(
    tx,
    closed.map(({ id }) => entry(id, { action: "status", changes: { status: ["CANCELLED", "OPEN"], ...extra } })),
  );
  return count;
}
