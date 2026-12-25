import "server-only";
import { logActivities } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";
import { autoFollowUpDates } from "./auto-dates";
import { closeTogether, followUpEntry, reopenTogether, type Who as Person } from "./together";

// The follow-ups of a quotation (plans/06-quotations.md, defaults 21 and 27). They are stored with the
// customer, so Accounts can have one too, and not with the enquiry it came from. Called inside the
// quotation's own transaction.

type Who = Person & { quotation: { id: string; number: string }; customer: { id: string; name: string } };

const group = ({ companyId, userId, quotation, customer }: Who) => ({
  companyId,
  userId,
  where: { quotationId: quotation.id },
  label: customer.name,
  extra: { quotation: [null, quotation.number] as [null, string] },
});

export const closeWithQuotation = (tx: ScopedTx, who: Who): Promise<number> => closeTogether(tx, group(who));

export const reopenWithQuotation = (tx: ScopedTx, who: Who): Promise<number> => reopenTogether(tx, group(who));

/**
 * A version was sent: the app plans the calls for the person who sent it. Its own open ones from the
 * version before are closed with a reason, so "Open again" doesn't bring them back; those written by
 * hand stay. Returns how many were planned.
 */
export async function planAfterSending(
  tx: ScopedTx,
  who: Who,
  input: { days: string; sentOn: Date; note: string; replacedNote: string },
): Promise<number> {
  const entry = followUpEntry({ ...who, label: who.customer.name });
  const old = await tx.followUp.findMany({
    where: { quotationId: who.quotation.id, isAuto: true, status: "OPEN" },
    select: { id: true },
  });
  if (old.length > 0) {
    await tx.followUp.updateMany({
      where: { id: { in: old.map(({ id }) => id) }, status: "OPEN" },
      data: { status: "CANCELLED", outcome: input.replacedNote, doneAt: new Date() },
    });
    await logActivities(
      tx,
      old.map(({ id }) =>
        entry(id, {
          action: "status",
          changes: { status: ["OPEN", "CANCELLED"], outcome: [null, input.replacedNote] },
        }),
      ),
    );
  }

  const dates = autoFollowUpDates(input.days, input.sentOn);
  for (const dueDate of dates) {
    const created = await tx.followUp.create({
      data: {
        companyId: who.companyId,
        customerId: who.customer.id,
        quotationId: who.quotation.id,
        note: input.note,
        dueDate,
        isAuto: true,
        assignedToId: who.userId,
        createdById: who.userId,
      },
      select: { id: true },
    });
    await logActivities(tx, [
      entry(created.id, { action: "create", changes: { quotation: [null, who.quotation.number] } }),
    ]);
  }
  return dates.length;
}
