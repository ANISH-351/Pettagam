import "server-only";
import { randomUUID } from "node:crypto";
import { chunks } from "@/features/imports/module";
import { lockMoney } from "@/features/payments/settle";
import { parseISODate } from "@/lib/dates";
import { logActivities, type ActivityEntry } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";
import { invoiceLabel } from "./label";
import { oldBill } from "./old-bill";
import { dueDateFor } from "./queries";
import { nextOldNumber } from "./schemas";

// Old bills from a customer import, and taking them back (plans/08-invoices.md, default 26).

type Run = { batchId: string; companyId: string; userId: string };
type Due = { customerId: string; amount: string; date: string; number: string | null };

export async function addOldBills(tx: ScopedTx, { batchId, companyId, userId }: Run, dues: Due[]): Promise<void> {
  if (dues.length === 0) return;
  const [company, used] = await Promise.all([
    tx.company.findUniqueOrThrow({ where: { id: companyId }, select: { defaultCreditDays: true, docLanguage: true } }),
    tx.invoice.findMany({ where: { kind: "OPENING_BALANCE", number: { startsWith: "OLD-" } }, select: { number: true } }),
  ]);
  const customers = new Map<string, Awaited<ReturnType<typeof tx.customer.findMany>>[number]>();
  for (const part of chunks(dues)) {
    const found = await tx.customer.findMany({ where: { id: { in: part.map((due) => due.customerId) } } });
    for (const customer of found) customers.set(customer.id, customer);
  }

  let last = nextOldNumber([...used.map((row) => row.number), ...dues.flatMap((due) => due.number ?? [])]);
  const nextFree = () => {
    const number = last;
    last = nextOldNumber([number]);
    return number;
  };
  const activity: ActivityEntry[] = [];
  const rows = dues.map((due) => {
    const customer = customers.get(due.customerId)!;
    const invoiceDate = parseISODate(due.date)!;
    const bill = oldBill({
      number: due.number ?? nextFree(),
      invoiceDate,
      dueDate: dueDateFor(invoiceDate, customer.creditDays, company.defaultCreditDays),
      amount: due.amount,
      customer,
    });
    const id = randomUUID();
    activity.push({
      companyId,
      userId,
      entityType: "invoice",
      entityId: id,
      entityLabel: invoiceLabel({ number: bill.number, customer }),
      action: "old_due",
      changes: { invoiceDate: [null, invoiceDate.toISOString()], grandTotal: [null, bill.grandTotal] },
      meta: { importBatchId: batchId },
    });
    return { ...bill, id, companyId, customerId: customer.id, language: company.docLanguage, createdById: userId, importBatchId: batchId };
  });
  for (const part of chunks(rows)) await tx.invoice.createMany({ data: part });
  await logActivities(tx, activity);
}

/** Cancels the bills of an import that no money was set against. The others stay, and so do their customers. */
export async function cancelImportedBills(tx: ScopedTx, { batchId, companyId, userId }: Run, reason: string): Promise<void> {
  await lockMoney(tx, companyId);
  const bills = await tx.invoice.findMany({
    where: { importBatchId: batchId, status: "ISSUED", amountPaid: 0 },
    select: { id: true, number: true, customer: { select: { name: true } } },
  });
  for (const part of chunks(bills)) {
    await tx.invoice.updateMany({
      where: { id: { in: part.map(({ id }) => id) } },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
  }
  await logActivities(
    tx,
    bills.map((bill) => ({
      companyId,
      userId,
      entityType: "invoice" as const,
      entityId: bill.id,
      entityLabel: invoiceLabel(bill),
      action: "status" as const,
      changes: { status: ["ISSUED", "CANCELLED"], cancelReason: [null, reason] },
      meta: { importBatchId: batchId },
    })),
  );
}
