import { invoiceLabel } from "../../src/features/invoices/label";
import { oldBill } from "../../src/features/invoices/old-bill";
import { receiptLabel } from "../../src/features/payments/label";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, addMonths, daysBetween, financialYear, startOfMonth, toBusinessDate, toISODate, todayIST } from "../../src/lib/dates";
import { formatDocNumber } from "../../src/lib/numbering";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_OLDER, OLDER_BILL_DAYS } from "./data/older";

// Puts data/older.ts into the database the way the app itself would have written it: old bills, a receipt for each
// one, and their history. Accounts typed them in once the customer was in the app. Runs before the demo orders,
// whose receipts go on with the next numbers.

const BY = "demo-user-accounts";

export async function createDemoOlder(db: RawPrismaClient, companyId: string): Promise<number> {
  const [company, customers] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.customer.findMany({ where: { companyId } }),
  ]);
  const today = todayIST();
  const used: Record<string, number> = {};
  const invoices: Prisma.InvoiceCreateManyInput[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];
  const allocations: Prisma.PaymentAllocationCreateManyInput[] = [];
  const log: Prisma.ActivityLogCreateManyInput[] = [];

  DEMO_OLDER.map((demo) => {
    const customer = customers.find((one) => one.name === demo.customer);
    if (!customer) throw new Error(`The demo data has no customer called ${demo.customer}.`);
    const paymentDate = addDays(startOfMonth(addMonths(today, -demo.monthsAgo)), demo.day - 1);
    // On the day itself, or a day after the customer came into the app.
    const enteredDaysAgo = Math.min(daysBetween(paymentDate, today), daysBetween(toBusinessDate(customer.createdAt), today) - 1);
    return { demo, customer, paymentDate, enteredDaysAgo };
  })
    .toSorted((a, b) => b.enteredDaysAgo - a.enteredDaysAgo || a.paymentDate.getTime() - b.paymentDate.getTime())
    .forEach(({ demo, customer, paymentDate, enteredDaysAgo }, index) => {
      const pad = String(index + 1).padStart(2, "0");
      const [invoiceId, paymentId] = [`demo-older-bill-${pad}`, `demo-older-receipt-${pad}`];
      const invoiceDate = addDays(paymentDate, -OLDER_BILL_DAYS);
      const fy = financialYear(paymentDate);
      used[fy] = (used[fy] ?? 0) + 1;
      const number = formatDocNumber(company.receiptPrefix, fy, used[fy]);
      const [billAt, paidAt] = [at(enteredDaysAgo, 3), at(enteredDaysAgo, 4)];
      invoices.push({
        ...oldBill({
          number: demo.number,
          invoiceDate,
          dueDate: addDays(invoiceDate, customer.creditDays ?? company.defaultCreditDays),
          amount: demo.amount,
          customer,
        }),
        amountPaid: demo.amount,
        balanceDue: "0.00",
        id: invoiceId,
        companyId,
        customerId: customer.id,
        language: company.docLanguage,
        createdById: BY,
        createdAt: billAt,
      });
      payments.push({
        id: paymentId,
        companyId,
        number,
        customerId: customer.id,
        paymentDate,
        clearedOn: paymentDate,
        mode: demo.mode,
        amount: demo.amount,
        reference: demo.reference ?? null,
        createdById: BY,
        createdAt: paidAt,
      });
      allocations.push({ companyId, paymentId, invoiceId, amount: demo.amount, createdAt: paidAt });
      const bill = { companyId, userId: BY, entityType: "invoice", entityId: invoiceId, entityLabel: invoiceLabel({ number: demo.number, customer }) };
      log.push(
        { ...bill, action: "old_due", changes: { invoiceDate: [null, invoiceDate.toISOString()], grandTotal: [null, demo.amount] }, createdAt: billAt },
        {
          companyId,
          userId: BY,
          entityType: "payment",
          entityId: paymentId,
          entityLabel: receiptLabel(number, customer),
          action: "create",
          changes: {
            amount: [null, demo.amount],
            paymentDate: [null, toISODate(paymentDate)],
            mode: [null, demo.mode],
            ...(demo.reference ? { reference: [null, demo.reference] } : {}),
            [`bill:${demo.number}`]: [null, demo.amount],
          },
          createdAt: paidAt,
        },
        { ...bill, action: "update", changes: { receipt: [null, number], amountPaid: ["0.00", demo.amount] }, createdAt: paidAt },
      );
    });

  await db.$transaction([
    db.invoice.createMany({ data: invoices }),
    db.payment.createMany({ data: payments }),
    db.paymentAllocation.createMany({ data: allocations }),
    db.activityLog.createMany({ data: log }),
    db.documentSequence.createMany({
      data: Object.entries(used).map(([fy, count]) => ({ companyId, docType: "RECEIPT" as const, financialYear: fy, nextNumber: count + 1 })),
    }),
  ]);
  return invoices.length;
}
