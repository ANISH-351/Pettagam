import en from "../../messages/en.json";
import { documentTotals, rateSummary } from "../../src/features/documents/lines";
import { docTax } from "../../src/features/documents/tax";
import { orderLabel } from "../../src/features/orders/label";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, financialYear, toISODate, todayIST } from "../../src/lib/dates";
import { toDec } from "../../src/lib/money";
import { formatDocNumber } from "../../src/lib/numbering";
import { formatQty } from "../../src/lib/quantity";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_ORDERS } from "./data/orders";

// Puts data/orders.ts into the database the way the app itself would have written it: totals, last
// rates, advances, the history and the next numbers. Runs after the demo quotations and the older bills.

const quotationId = (n: number) => `demo-quotation-${String(n).padStart(2, "0")}`;

export async function createDemoOrders(db: RawPrismaClient, companyId: string): Promise<number> {
  const [company, customers, items, quotations, lastRates, sequences] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.customer.findMany({ where: { companyId } }),
    db.item.findMany({ where: { companyId } }),
    db.quotation.findMany({
      where: { companyId, status: "WON" },
      select: {
        id: true,
        number: true,
        customerId: true,
        currentRevision: true,
        versions: { select: { revision: true, items: { orderBy: { sortOrder: "asc" } } } },
      },
    }),
    db.customerItemRate.findMany({ where: { companyId } }),
    db.documentSequence.findMany({ where: { companyId, docType: "RECEIPT" } }),
  ]);
  const named = <T extends { name: string }>(rows: T[], name: string): T => {
    const row = rows.find((known) => known.name === name);
    if (!row) throw new Error(`The demo data has nothing called ${name}.`);
    return row;
  };
  const today = todayIST();

  const orders: Prisma.OrderCreateManyInput[] = [];
  const lines: Prisma.OrderItemCreateManyInput[] = [];
  const receipts: { daysAgo: number; row: Omit<Prisma.PaymentCreateManyInput, "number">; customer: string; order: string; by: string }[] = [];
  const log: Prisma.ActivityLogCreateManyInput[] = [];
  const rates = new Map<string, Prisma.CustomerItemRateCreateManyInput>();
  const used: Record<string, number> = {}; // numbers taken, by financial year

  DEMO_ORDERS.forEach((demo, index) => {
    const id = `demo-order-${String(index + 1).padStart(2, "0")}`;
    const customer = named(customers, demo.customer);
    const orderDate = addDays(today, -demo.daysAgo);
    const deliveryDate = addDays(today, demo.deliverIn);
    const fy = financialYear(orderDate);
    used[fy] = (used[fy] ?? 0) + 1;
    const number = formatDocNumber(company.orderPrefix, fy, used[fy]);
    const label = orderLabel({ number, customer });
    const tax = docTax(customer, {
      stateCode: company.stateCode,
      withGst: company.gstin !== null,
      roundOffTotals: company.roundOffTotals,
    });
    const bySupervisor = demo.by === "demo-user-supervisor";

    const wanted = "quotation" in demo.from ? quotationId(demo.from.quotation) : null;
    const quotation = wanted ? quotations.find((one) => one.id === wanted) : null;
    if (wanted && quotation?.customerId !== customer.id) throw new Error(`Quotation ${wanted} isn't won by ${customer.name}.`);
    const quoted = quotation?.versions.find((version) => version.revision === quotation.currentRevision);

    const own =
      quoted?.items.map((line) => ({
        itemId: line.itemId,
        name: line.name,
        description: line.description,
        hsnCode: line.hsnCode,
        unit: line.unit,
        qty: line.qty.toString(),
        rate: line.rate.toFixed(2),
        discountType: line.discountType,
        discountValue: line.discountValue?.toString() ?? null,
        gstRate: line.gstRate.toString(),
      })) ??
      ("lines" in demo.from ? demo.from.lines : []).map((line) => {
        const item = named(items, line.item);
        return {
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
    const result = documentTotals(own, tax);
    const grandTotal = result.totals.grandTotal.toFixed(2);
    const lastMove = demo.moves?.at(-1);

    orders.push({
      id,
      companyId,
      number,
      customerId: customer.id,
      quotationId: quotation?.id ?? null,
      orderDate,
      deliveryDate,
      buyerPoNumber: demo.poNumber ?? null,
      notes: demo.notes ?? null,
      status: demo.cancelled ? "CANCELLED" : (lastMove?.to ?? "CONFIRMED"),
      cancelReason: demo.cancelled?.reason ?? null,
      ratesToCheck: bySupervisor,
      createdById: demo.by,
      createdAt: at(demo.daysAgo, 6),
      taxType: tax.taxType,
      placeOfSupply: tax.placeOfSupply,
      ...result.totals,
    });
    own.forEach((line, sortOrder) => {
      const amounts = result.lines[sortOrder];
      lines.push({
        companyId,
        orderId: id,
        sortOrder: sortOrder + 1,
        ...line,
        discountAmount: amounts.discountAmount,
        taxableAmount: amounts.taxableAmount,
        cgstAmount: amounts.cgstAmount,
        sgstAmount: amounts.sgstAmount,
        igstAmount: amounts.igstAmount,
        lineTotal: amounts.lineTotal,
      });
      // The last rate, unless a later quotation gave another one. Unchecked rates don't count.
      if (quotation || bySupervisor) return;
      const newer = lastRates.some(
        (rate) => rate.customerId === customer.id && rate.itemId === line.itemId && rate.sourceDate > orderDate,
      );
      if (newer) return;
      rates.set(`${customer.id}:${line.itemId}`, {
        companyId,
        customerId: customer.id,
        itemId: line.itemId,
        rate: line.rate,
        discountType: line.discountType,
        discountValue: line.discountValue,
        sourceType: "order",
        sourceNumber: number,
        sourceDate: orderDate,
      });
    });

    // The history
    const entry = { companyId, entityType: "order", entityId: id, entityLabel: label };
    log.push({
      ...entry,
      userId: demo.by,
      action: "create",
      changes: {
        ...(quotation ? { quotation: [null, quotation.number] } : {}),
        deliveryDate: [null, deliveryDate.toISOString()],
        grandTotal: [null, grandTotal],
        ...Object.fromEntries(
          own.flatMap((line) => [
            [`qty:${line.name}`, [null, `${formatQty(line.qty)} ${en.units[line.unit]}`]],
            [`rate:${line.name}`, [null, rateSummary(line)]],
          ]),
        ),
      },
      createdAt: at(demo.daysAgo, 6),
    });
    let status: string = "CONFIRMED";
    for (const move of demo.moves ?? []) {
      log.push({ ...entry, userId: move.by, action: "status", changes: { status: [status, move.to] }, createdAt: at(move.daysAgo, 7) });
      status = move.to;
    }
    if (demo.cancelled) {
      log.push({
        ...entry,
        userId: "demo-user-owner",
        action: "status",
        changes: { status: [status, "CANCELLED"], cancelReason: [null, demo.cancelled.reason] },
        createdAt: at(demo.cancelled.daysAgo, 7),
      });
    }

    const { advance } = demo;
    if (advance) {
      const amount = toDec(grandTotal).times(advance.share).dividedBy(100).toFixed(0);
      const paymentDate = addDays(today, -advance.daysAgo);
      receipts.push({
        daysAgo: advance.daysAgo,
        customer: customer.name,
        order: number,
        by: advance.by,
        row: {
          companyId,
          customerId: customer.id,
          orderId: id,
          paymentDate,
          clearedOn: paymentDate,
          mode: advance.mode,
          amount: `${amount}.00`,
          unallocated: `${amount}.00`,
          status: "CLEARED",
          reference: advance.reference ?? null,
          createdById: advance.by,
          createdAt: at(advance.daysAgo, 8),
        },
      });
    }
  });

  // Receipts are numbered by the day the money came, going on after the older ones (older.ts).
  const receiptsUsed: Record<string, number> = Object.fromEntries(sequences.map((row) => [row.financialYear, row.nextNumber - 1]));
  const payments = receipts
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .map(({ row, customer, order, by }, index): Prisma.PaymentCreateManyInput => {
      const paymentDate = row.paymentDate as Date;
      const fy = financialYear(paymentDate);
      receiptsUsed[fy] = (receiptsUsed[fy] ?? 0) + 1;
      const id = `demo-payment-${String(index + 1).padStart(2, "0")}`;
      const number = formatDocNumber(company.receiptPrefix, fy, receiptsUsed[fy]);
      log.push({
        companyId,
        userId: by,
        entityType: "payment",
        entityId: id,
        entityLabel: `${number} · ${customer}`,
        action: "create",
        changes: {
          order: [null, order],
          amount: [null, String(row.amount)],
          paymentDate: [null, toISODate(paymentDate)],
          mode: [null, row.mode],
          ...(row.reference ? { reference: [null, row.reference] } : {}),
        },
        createdAt: row.createdAt,
      });
      return { id, number, ...row };
    });

  const sequence = (docType: "ORDER" | "RECEIPT", numbers: Record<string, number>) =>
    Object.entries(numbers).map(([fy, count]) => ({ companyId, docType, financialYear: fy, nextNumber: count + 1 }));
  await db.$transaction([
    db.order.createMany({ data: orders }),
    db.orderItem.createMany({ data: lines }),
    db.payment.createMany({ data: payments }),
    db.customerItemRate.deleteMany({
      where: { companyId, OR: [...rates.values()].map(({ customerId, itemId }) => ({ customerId, itemId })) },
    }),
    db.customerItemRate.createMany({ data: [...rates.values()] }),
    db.activityLog.createMany({ data: log }),
    db.documentSequence.deleteMany({ where: { companyId, docType: "RECEIPT" } }),
    db.documentSequence.createMany({ data: [...sequence("ORDER", used), ...sequence("RECEIPT", receiptsUsed)] }),
  ]);
  return orders.length;
}
