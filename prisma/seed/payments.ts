import { randomBytes } from "node:crypto";
import en from "../../messages/en.json";
import { fillTemplate } from "../../src/features/messages/placeholders";
import { shareOut } from "../../src/features/payments/allocate";
import { receiptLabel } from "../../src/features/payments/label";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, financialYear, formatDate, toISODate, todayIST } from "../../src/lib/dates";
import { D, formatMoney, toDec } from "../../src/lib/money";
import { formatDocNumber } from "../../src/lib/numbering";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_PAYMENTS, DEMO_REMINDERS, type DemoPayment } from "./data/payments";

// Puts data/payments.ts into the database the way the app itself would have written it: receipts, what they pay,
// the history on both sides, the reminders with their links, and the next number. Runs after the demo invoices.

export async function createDemoPayments(db: RawPrismaClient, companyId: string): Promise<number> {
  const [company, customers, invoices, sequences] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.customer.findMany({ where: { companyId } }),
    db.invoice.findMany({ where: { companyId } }),
    db.documentSequence.findMany({ where: { companyId, docType: "RECEIPT" } }),
  ]);
  const today = todayIST();
  const customerNamed = (name: string) => {
    const found = customers.find((one) => one.name === name);
    if (!found) throw new Error(`The demo data has no customer called ${name}.`);
    return found;
  };
  const billOf = (bill: DemoPayment["bills"][number], customerId: string) => {
    const id = typeof bill === "number" ? `demo-invoice-${pad(bill)}` : `demo-old-bill-${pad(Number(bill.slice(4)))}`;
    const found = invoices.find((invoice) => invoice.id === id);
    if (!found || found.customerId !== customerId || found.status !== "ISSUED") throw new Error(`${id} can't be paid by this customer.`);
    return found;
  };

  const money = new Map(invoices.map((invoice) => [invoice.id, { paid: toDec(invoice.amountPaid), left: toDec(invoice.balanceDue) }]));
  const changed = new Set<string>();
  const next = new Map(sequences.map((row) => [row.financialYear, row.nextNumber]));
  const payments: Prisma.PaymentCreateManyInput[] = [];
  const allocations: Prisma.PaymentAllocationCreateManyInput[] = [];
  const links: Prisma.PublicLinkCreateManyInput[] = [];
  const log: Prisma.ActivityLogCreateManyInput[] = [];

  DEMO_PAYMENTS.forEach((demo, index) => {
    const id = `demo-receipt-${pad(index + 1)}`;
    const customer = customerNamed(demo.customer);
    const paymentDate = addDays(today, -demo.daysAgo);
    const fy = financialYear(paymentDate);
    const count = next.get(fy) ?? 1;
    next.set(fy, count + 1);
    const number = formatDocNumber(company.receiptPrefix, fy, count);
    const createdAt = at(demo.daysAgo, 5 + (index % 2));

    const bills = demo.bills.map((bill) => billOf(bill, customer.id));
    const open = bills.reduce((sum, bill) => sum.plus(money.get(bill.id)!.left), new D(0));
    const taxable = bills.reduce((sum, bill) => sum.plus(toDec(bill.taxableTotal)), new D(0));
    const tds = taxable.times(demo.tdsPercent ?? 0).div(100).toDecimalPlaces(0);
    const discount = toDec(demo.discount);
    const amount = demo.amount ? toDec(demo.amount) : open.minus(tds).minus(discount);
    const whole = amount.plus(tds).plus(discount);
    const { shares, over } = shareOut(
      whole,
      bills.map((bill) => ({ id: bill.id, left: money.get(bill.id)!.left, total: bill.grandTotal })),
      bills.map((bill) => ({ id: bill.id, amount: null })),
    );

    const label = receiptLabel(number, customer);
    const entry = { companyId, entityType: "payment", entityId: id, entityLabel: label };
    const onBills = bills.flatMap((bill) => {
      const share = shares.get(bill.id);
      return share ? [{ bill, share }] : [];
    });
    payments.push({
      id,
      companyId,
      number,
      customerId: customer.id,
      paymentDate,
      clearedOn: demo.cancelled ? null : paymentDate,
      mode: demo.mode,
      amount: amount.toFixed(2),
      tdsAmount: tds.toFixed(2),
      discountAmount: discount.toFixed(2),
      unallocated: demo.cancelled ? "0.00" : over.toFixed(2),
      status: demo.cancelled ? "CANCELLED" : "CLEARED",
      cancelledAt: demo.cancelled ? at(demo.daysAgo, 7) : null,
      cancelReason: demo.cancelled?.reason ?? null,
      reference: demo.reference ?? null,
      note: demo.note ?? null,
      createdById: demo.by,
      createdAt,
    });
    log.push({
      ...entry,
      userId: demo.by,
      action: "create",
      changes: {
        amount: [null, amount.toFixed(2)],
        ...(tds.isZero() ? {} : { tdsAmount: [null, tds.toFixed(2)] }),
        ...(discount.isZero() ? {} : { discountAmount: [null, discount.toFixed(2)] }),
        paymentDate: [null, toISODate(paymentDate)],
        mode: [null, demo.mode],
        ...(demo.reference ? { reference: [null, demo.reference] } : {}),
        ...(demo.note ? { notes: [null, demo.note] } : {}),
        ...Object.fromEntries(onBills.map(({ bill, share }) => [`bill:${bill.number}`, [null, share.toFixed(2)]])),
      },
      createdAt,
    });

    for (const { bill, share } of onBills) {
      const before = money.get(bill.id)!;
      const after = { paid: before.paid.plus(share), left: before.left.minus(share) };
      const entryOf = (from: typeof before, to: typeof before, createdAt: Date) => ({
        companyId,
        userId: demo.by,
        entityType: "invoice",
        entityId: bill.id,
        entityLabel: `${bill.number} · ${customer.name}`,
        action: "update",
        changes: { receipt: [null, number], amountPaid: [from.paid.toFixed(2), to.paid.toFixed(2)] },
        createdAt,
      });
      log.push(entryOf(before, after, createdAt));
      if (demo.cancelled) {
        log.push(entryOf(after, before, at(demo.daysAgo, 7)));
        continue;
      }
      money.set(bill.id, after);
      changed.add(bill.id);
      allocations.push({ companyId, paymentId: id, invoiceId: bill.id, amount: share.toFixed(2), createdAt });
    }
    if (demo.cancelled) {
      log.push({
        ...entry,
        userId: demo.by,
        action: "status",
        changes: { status: ["CLEARED", "CANCELLED"], cancelReason: [null, demo.cancelled.reason] },
        meta: { bills: onBills.map(({ bill }) => bill.id) },
        createdAt: at(demo.daysAgo, 7),
      });
    }
  });

  for (const demo of DEMO_REMINDERS) {
    const customer = customerNamed(demo.customer);
    const bill = billOf(demo.bill, customer.id);
    const createdAt = at(demo.daysAgo, 3);
    const amount = toDec(bill.balanceDue).toFixed(2); // before the payments above
    const token = randomBytes(32).toString("base64url");
    const link = `${process.env.APP_URL ?? "http://localhost:3000"}/p/${token}`;
    const message = fillTemplate("PAYMENT_REMINDER", en.messageTemplates.PAYMENT_REMINDER, {
      customer_name: customer.contactPerson ?? customer.name,
      amount: formatMoney(amount),
      bills: bill.number,
      due_date: formatDate(bill.dueDate),
      link,
      upi_link: `${link}#pay`,
      company_name: company.name,
    });
    links.push({
      companyId,
      token,
      type: "STATEMENT",
      customerId: customer.id,
      language: "EN",
      expiresAt: addDays(createdAt, 30),
      viewCount: demo.opened?.times ?? 0,
      lastViewedAt: demo.opened ? at(demo.opened.daysAgo, 6) : null,
      createdById: demo.by,
      createdAt,
    });
    log.push({
      companyId,
      userId: demo.by,
      entityType: "customer",
      entityId: customer.id,
      entityLabel: customer.name,
      action: "reminder",
      changes: { sentTo: [null, customer.whatsappPhone ?? customer.phone], amount: [null, amount], bills: [null, bill.number] },
      meta: { message },
      createdAt,
    });
  }

  await db.$transaction([
    db.payment.createMany({ data: payments }),
    db.paymentAllocation.createMany({ data: allocations }),
    ...[...changed].map((id) => {
      const { paid, left } = money.get(id)!;
      return db.invoice.update({ where: { id }, data: { amountPaid: paid.toFixed(2), balanceDue: left.toFixed(2) } });
    }),
    db.publicLink.createMany({ data: links }),
    db.activityLog.createMany({ data: log }),
    db.documentSequence.deleteMany({ where: { companyId, docType: "RECEIPT" } }),
    db.documentSequence.createMany({
      data: [...next].map(([fy, nextNumber]) => ({ companyId, docType: "RECEIPT" as const, financialYear: fy, nextNumber })),
    }),
  ]);
  return payments.length;
}

const pad = (index: number) => String(index).padStart(2, "0");
