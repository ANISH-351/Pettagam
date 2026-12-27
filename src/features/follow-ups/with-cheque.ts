import "server-only";
import { can } from "@/lib/permissions";
import { logActivities, type Changes } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";
import { followUpEntry, type Who as Person } from "./together";

// The follow-up of a bounced cheque (plans/10-cheques.md, default 15). Called inside the cheque's own transaction.

type Who = Person & { customer: { id: string; name: string } };

const entryFor = (who: Who) => followUpEntry({ ...who, label: who.customer.name });

/**
 * For today, to whoever recorded the cheque; when they no longer work with payments, to whoever marked the
 * bounce. `invoiceId` is the oldest bill that is open again.
 */
export async function planAfterBounce(
  tx: ScopedTx,
  who: Who,
  input: { recordedById: string | null; note: string; dueDate: Date; invoiceId: string | null },
): Promise<{ id: string; name: string }> {
  const people = await tx.user.findMany({
    where: { id: { in: [who.userId, ...(input.recordedById ? [input.recordedById] : [])] } },
    select: { id: true, name: true, role: true, isActive: true },
  });
  const recordedBy = people.find(({ id }) => id === input.recordedById);
  const marker = people.find(({ id }) => id === who.userId)!;
  const person = recordedBy?.isActive && can(recordedBy.role, "cheques.manage") ? recordedBy : marker;
  const { id } = await tx.followUp.create({
    data: {
      companyId: who.companyId,
      customerId: who.customer.id,
      invoiceId: input.invoiceId,
      note: input.note,
      dueDate: input.dueDate,
      isAuto: true,
      assignedToId: person.id,
      createdById: who.userId,
    },
    select: { id: true },
  });
  await logActivities(tx, [entryFor(who)(id, { action: "create", changes: { note: [null, input.note] } })]);
  return { id, name: person.name };
}

async function change(tx: ScopedTx, who: Who, id: string, from: "OPEN" | "CANCELLED", data: { outcome: string | null; doneAt: Date | null }) {
  const to = from === "OPEN" ? "CANCELLED" : "OPEN";
  const { count } = await tx.followUp.updateMany({ where: { id, status: from }, data: { status: to, ...data } });
  if (count === 0) return false;
  const changes: Changes = { status: [from, to], ...(data.outcome ? { outcome: [null, data.outcome] } : {}) };
  await logActivities(tx, [entryFor(who)(id, { action: "status", changes })]);
  return true;
}

/** The cheque is at the bank again. One that somebody finished already stays as it is; says whether it was open. */
export const closeAfterBounce = (tx: ScopedTx, who: Who, id: string, outcome: string): Promise<boolean> =>
  change(tx, who, id, "OPEN", { outcome, doneAt: new Date() });

/** It bounced after all. Only for one that closeAfterBounce() closed. */
export const reopenAfterBounce = (tx: ScopedTx, who: Who, id: string): Promise<boolean> =>
  change(tx, who, id, "CANCELLED", { outcome: null, doneAt: null });
