import { randomBytes } from "node:crypto";
import en from "../../messages/en.json";
import { documentTotals, lineSummary } from "../../src/features/documents/lines";
import { docTax } from "../../src/features/documents/tax";
import { billTo, sellerToKeep } from "../../src/features/invoices/document";
import { invoiceLabel } from "../../src/features/invoices/label";
import { oldBill } from "../../src/features/invoices/old-bill";
import { nextOldNumber } from "../../src/features/invoices/schemas";
import { fillTemplate } from "../../src/features/messages/placeholders";
import { takeAdvances } from "../../src/features/payments/advance";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, financialYear, formatDate, todayIST } from "../../src/lib/dates";
import { D, formatMoney, toDec } from "../../src/lib/money";
import { formatDocNumber } from "../../src/lib/numbering";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_INVOICES, DEMO_OLD_BILLS } from "./data/invoices";

// Puts data/invoices.ts into the database the way the app itself would have written it: totals, what is
// billed of the orders, the advances on them, last rates, links, the history and the next number. Runs
// after the demo orders.

export async function createDemoInvoices(db: RawPrismaClient, companyId: string): Promise<number> {
  const [company, customers, items, orders, payments, lastRates] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId }, include: { logo: { select: { updatedAt: true } } } }),
    db.customer.findMany({ where: { companyId } }),
    db.item.findMany({ where: { companyId } }),
    db.order.findMany({ where: { companyId }, include: { items: { orderBy: { sortOrder: "asc" } } } }),
    db.payment.findMany({ where: { companyId, status: "CLEARED" }, orderBy: { paymentDate: "asc" } }),
    db.customerItemRate.findMany({ where: { companyId } }),
  ]);
  const named = <T extends { name: string }>(rows: T[], name: string): T => {
    const row = rows.find((known) => known.name === name);
    if (!row) throw new Error(`The demo data has nothing called ${name}.`);
    return row;
  };
  const today = todayIST();
  const seller = sellerToKeep(company);

  const invoices: Prisma.InvoiceCreateManyInput[] = [];
  const lines: Prisma.InvoiceItemCreateManyInput[] = [];
  const allocations: Prisma.PaymentAllocationCreateManyInput[] = [];
  const links: Prisma.PublicLinkCreateManyInput[] = [];
  const log: Prisma.ActivityLogCreateManyInput[] = [];
  const rates = new Map<string, Prisma.CustomerItemRateCreateManyInput>();
  const billed = new Map<string, InstanceType<typeof D>>(); // by order line
  const unused = new Map(payments.map((payment) => [payment.id, toDec(payment.unallocated)]));
  const used: Record<string, number> = {}; // numbers taken, by financial year

  DEMO_INVOICES.forEach((demo, index) => {
    const id = `demo-invoice-${String(index + 1).padStart(2, "0")}`;
    const customer = named(customers, demo.customer);
    const invoiceDate = addDays(today, -demo.daysAgo);
    const dueDate = addDays(invoiceDate, customer.creditDays ?? company.defaultCreditDays);
    const fy = financialYear(invoiceDate);
    used[fy] = (used[fy] ?? 0) + 1;
    const number = formatDocNumber(company.invoicePrefix, fy, used[fy]);
    const tax = docTax(customer, {
      stateCode: company.stateCode,
      withGst: company.gstin !== null,
      roundOffTotals: company.roundOffTotals,
    });

    const { from } = demo;
    const orderId = "order" in from ? `demo-order-${String(from.order).padStart(2, "0")}` : null;
    const order = orders.find((one) => one.id === orderId) ?? null;
    if (orderId && order?.customerId !== customer.id) throw new Error(`${orderId} isn't an order of ${customer.name}.`);
    const own =
      "order" in from
        ? order!.items.flatMap((line) => {
            const qty = from.qty === "all" ? line.qty.toString() : from.qty[line.name];
            if (!qty) return [];
            return [
              {
                orderItemId: line.id,
                itemId: line.itemId,
                name: line.name,
                description: line.description,
                hsnCode: line.hsnCode,
                unit: line.unit,
                qty,
                rate: line.rate.toFixed(2),
                discountType: line.discountType,
                discountValue: line.discountValue?.toString() ?? null,
                gstRate: line.gstRate.toString(),
              },
            ];
          })
        : from.lines.map((line) => {
            const item = named(items, line.item);
            return {
              orderItemId: null,
              itemId: item.id,
              name: item.name,
              description: line.description ?? item.description,
              hsnCode: item.hsnCode,
              unit: item.unit,
              qty: line.qty,
              rate: line.rate ?? item.defaultRate?.toFixed(2) ?? "0.00",
              discountType: line.percentOff ? ("PERCENT" as const) : null,
              discountValue: line.percentOff ?? null,
              gstRate: item.gstRate.toString(),
            };
          });
    if (own.length === 0) throw new Error(`Demo invoice ${index + 1} has no lines.`);
    const result = documentTotals(own, tax);
    const grandTotal = result.totals.grandTotal.toFixed(2);
    own.forEach((line, sortOrder) => {
      const amounts = result.lines[sortOrder];
      lines.push({
        companyId,
        invoiceId: id,
        sortOrder: sortOrder + 1,
        ...line,
        discountAmount: amounts.discountAmount,
        taxableAmount: amounts.taxableAmount,
        cgstAmount: amounts.cgstAmount,
        sgstAmount: amounts.sgstAmount,
        igstAmount: amounts.igstAmount,
        lineTotal: amounts.lineTotal,
      });
      if (line.orderItemId && !demo.cancelled) {
        billed.set(line.orderItemId, (billed.get(line.orderItemId) ?? new D(0)).plus(toDec(line.qty)));
      }
      const newer = lastRates.some(
        (rate) => rate.customerId === customer.id && rate.itemId === line.itemId && rate.sourceDate > invoiceDate,
      );
      if (newer) return;
      rates.set(`${customer.id}:${line.itemId}`, {
        companyId,
        customerId: customer.id,
        itemId: line.itemId,
        rate: line.rate,
        discountType: line.discountType,
        discountValue: line.discountValue,
        sourceType: "invoice",
        sourceNumber: number,
        sourceDate: invoiceDate,
      });
    });

    // The advance of the order. A cancelled one gave it back.
    const held = payments
      .filter((payment) => payment.customerId === customer.id && payment.orderId === orderId)
      .map((payment) => ({ id: payment.id, orderId, unallocated: unused.get(payment.id)!, order: null }));
    const taken = demo.cancelled || !orderId ? [] : takeAdvances(grandTotal, orderId, held);
    for (const { paymentId, amount } of taken) {
      unused.set(paymentId, unused.get(paymentId)!.minus(amount));
      allocations.push({ companyId, paymentId, invoiceId: id, amount: amount.toFixed(2), createdAt: at(demo.daysAgo, 2) });
    }
    const amountPaid = taken.reduce((sum, { amount }) => sum.plus(amount), new D(0));

    invoices.push({
      id,
      companyId,
      number,
      ownNumber: number,
      customerId: customer.id,
      orderId,
      invoiceDate,
      dueDate,
      status: demo.cancelled ? "CANCELLED" : "ISSUED",
      cancelReason: demo.cancelled?.reason ?? null,
      cancelledAt: demo.cancelled ? at(demo.cancelled.daysAgo) : null,
      language: company.docLanguage,
      ...billTo(customer),
      shipToAddress: demo.shipTo ?? null,
      buyerPoNumber: demo.poNumber ?? order?.buyerPoNumber ?? null,
      seller: demo.given ? seller : undefined,
      givenAt: demo.given ? at(demo.given.daysAgo, 4) : null,
      notes: demo.notes ?? null,
      terms: company.invoiceTerms,
      amountPaid: amountPaid.toFixed(2),
      balanceDue: toDec(grandTotal).minus(amountPaid).toFixed(2),
      createdById: demo.by,
      createdAt: at(demo.daysAgo, 2),
      taxType: tax.taxType,
      placeOfSupply: tax.placeOfSupply,
      ...result.totals,
    });

    // The history
    const entry = { companyId, entityType: "invoice", entityId: id, entityLabel: invoiceLabel({ number, customer }) };
    log.push({
      ...entry,
      userId: demo.by,
      action: "create",
      changes: {
        ...(order ? { order: [null, order.number] } : {}),
        invoiceDate: [null, invoiceDate.toISOString()],
        dueDate: [null, dueDate.toISOString()],
        grandTotal: [null, grandTotal],
        ...(amountPaid.isZero() ? {} : { amountPaid: [null, amountPaid.toFixed(2)] }),
        ...Object.fromEntries(own.map((line) => [`line:${line.name}`, [null, lineSummary(line, en.units[line.unit])]])),
      },
      createdAt: at(demo.daysAgo, 2),
    });
    if (demo.given?.how === "print") {
      log.push({ ...entry, userId: demo.by, action: "given", meta: { by: "print" }, createdAt: at(demo.given.daysAgo, 4) });
    }
    if (demo.given?.how === "whatsapp") {
      const token = randomBytes(32).toString("base64url");
      const message = fillTemplate("INVOICE_SEND", en.messageTemplates.INVOICE_SEND, {
        customer_name: customer.contactPerson ?? customer.name,
        number,
        amount: formatMoney(grandTotal),
        balance: formatMoney(toDec(grandTotal).minus(amountPaid)),
        due_date: formatDate(dueDate),
        link: `${process.env.APP_URL ?? "http://localhost:3000"}/p/${token}`,
        company_name: company.name,
      });
      log.push({
        ...entry,
        userId: demo.by,
        action: "whatsapp",
        changes: { sentTo: [null, customer.whatsappPhone ?? customer.phone] },
        meta: { message },
        createdAt: at(demo.given.daysAgo, 4),
      });
      links.push({
        companyId,
        token,
        type: "INVOICE",
        invoiceId: id,
        language: "EN",
        viewCount: demo.opened?.times ?? 0,
        lastViewedAt: demo.opened ? at(demo.opened.daysAgo, 6) : null,
        createdById: demo.by,
        createdAt: at(demo.given.daysAgo, 4),
      });
    }
    if (demo.cancelled) {
      log.push({
        ...entry,
        userId: "demo-user-owner",
        action: "status",
        changes: { status: ["ISSUED", "CANCELLED"], cancelReason: [null, demo.cancelled.reason] },
        createdAt: at(demo.cancelled.daysAgo),
      });
    }
  });

  let last = nextOldNumber([]);
  DEMO_OLD_BILLS.forEach((demo, index) => {
    const customer = named(customers, demo.customer);
    const invoiceDate = addDays(today, -demo.daysAgo);
    const number = demo.number ?? last;
    if (!demo.number) last = nextOldNumber([number]);
    const id = `demo-old-bill-${String(index + 1).padStart(2, "0")}`;
    const createdAt = at(demo.enteredDaysAgo, 5);
    invoices.push({
      ...oldBill({
        number,
        invoiceDate,
        dueDate: addDays(invoiceDate, customer.creditDays ?? company.defaultCreditDays),
        amount: demo.amount,
        customer,
      }),
      id,
      companyId,
      customerId: customer.id,
      language: company.docLanguage,
      createdById: "demo-user-accounts",
      createdAt,
    });
    log.push({
      companyId,
      userId: "demo-user-accounts",
      entityType: "invoice",
      entityId: id,
      entityLabel: invoiceLabel({ number, customer }),
      action: "old_due",
      changes: { invoiceDate: [null, invoiceDate.toISOString()], grandTotal: [null, demo.amount] },
      createdAt,
    });
  });

  await db.$transaction([
    // One by one, because only some have `seller`.
    ...invoices.map((data) => db.invoice.create({ data: data as Prisma.InvoiceUncheckedCreateInput })),
    db.invoiceItem.createMany({ data: lines }),
    db.paymentAllocation.createMany({ data: allocations }),
    ...[...billed].map(([id, qty]) => db.orderItem.update({ where: { id }, data: { invoicedQty: qty.toFixed(3) } })),
    ...[...unused].map(([id, left]) => db.payment.update({ where: { id }, data: { unallocated: left.toFixed(2) } })),
    db.customerItemRate.deleteMany({
      where: { companyId, OR: [...rates.values()].map(({ customerId, itemId }) => ({ customerId, itemId })) },
    }),
    db.customerItemRate.createMany({ data: [...rates.values()] }),
    db.publicLink.createMany({ data: links }),
    db.activityLog.createMany({ data: log }),
    db.documentSequence.createMany({
      data: Object.entries(used).map(([fy, count]) => ({ companyId, docType: "INVOICE" as const, financialYear: fy, nextNumber: count + 1 })),
    }),
  ]);
  return invoices.length;
}
