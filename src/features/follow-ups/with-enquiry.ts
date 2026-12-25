import "server-only";
import { logActivities } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";
import { closeTogether, followUpEntry, reopenTogether, type Who as Person } from "./together";

// What happens to open follow-ups when their enquiry is closed, opened again or handed over
// (plans/05-follow-ups.md, Q4 and default 13). Called inside the enquiry's own transaction.

type Who = Person & { enquiry: { id: string; name: string } };

const group = ({ companyId, userId, enquiry }: Who) => ({
  companyId,
  userId,
  where: { enquiryId: enquiry.id },
  label: enquiry.name,
});

export const closeWithEnquiry = (tx: ScopedTx, who: Who): Promise<number> => closeTogether(tx, group(who));

export const reopenWithEnquiry = (tx: ScopedTx, who: Who): Promise<number> => reopenTogether(tx, group(who));

/** The enquiry goes to someone else: the open follow-ups the previous person had on it go along. */
export async function handOverWithEnquiry(
  tx: ScopedTx,
  who: Who,
  from: { id: string; name: string } | null,
  to: { id: string; name: string },
): Promise<number> {
  if (!from || from.id === to.id) return 0;
  const theirs = await tx.followUp.findMany({
    where: { enquiryId: who.enquiry.id, status: "OPEN", assignedToId: from.id },
    select: { id: true },
  });
  if (theirs.length === 0) return 0;
  const { count } = await tx.followUp.updateMany({
    where: { id: { in: theirs.map(({ id }) => id) }, status: "OPEN", assignedToId: from.id },
    data: { assignedToId: to.id },
  });
  const entry = followUpEntry({ ...who, label: who.enquiry.name });
  await logActivities(
    tx,
    theirs.map(({ id }) => entry(id, { action: "update", changes: { assignedTo: [from.name, to.name] } })),
  );
  return count;
}
