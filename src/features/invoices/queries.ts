import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { docItemSelect } from "@/features/documents/queries";
import { addDays, financialYear } from "@/lib/dates";
import { D, toDec, type Dec } from "@/lib/money";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import type { InvoiceListShow } from "./list-url";
import type { Neighbours } from "./schemas";

export const INVOICE_PAGE_SIZE = 20;

const listSelect = {
  id: true,
  kind: true,
  number: true,
  status: true,
  invoiceDate: true,
  dueDate: true,
  grandTotal: true,
  amountPaid: true,
  balanceDue: true,
  givenAt: true,
  customer: { select: { id: true, name: true, deletedAt: true } },
  // Only for the badge: cheques on it that haven't cleared.
  allocations: { where: { payment: { status: "PENDING" } }, select: { amount: true, payment: { select: { status: true } } } },
} satisfies Prisma.InvoiceSelect;

export type InvoiceListRow = Prisma.InvoiceGetPayload<{ select: typeof listSelect }>;

/** Money is still to come. */
const OPEN = { status: "ISSUED", balanceDue: { gt: 0 } } satisfies Prisma.InvoiceWhereInput;

function shown(show: InvoiceListShow, today: Date): Prisma.InvoiceWhereInput {
  switch (show) {
    case "unpaid":
      return OPEN;
    case "overdue":
      return { ...OPEN, dueDate: { lt: today } };
    case "cheque":
      return { status: "ISSUED", balanceDue: { lte: 0 }, allocations: { some: { payment: { status: "PENDING" } } } };
    case "paid":
      return { status: "ISSUED", balanceDue: { lte: 0 }, allocations: { none: { payment: { status: "PENDING" } } } };
    case "cancelled":
      return { status: "CANCELLED" };
    case "all":
      return {};
  }
}

/** Newest first. The id only settles a tie, so pages never overlap. */
const NEWEST = [{ invoiceDate: "desc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.InvoiceOrderByWithRelationInput[];
/** What should have been paid first. */
const URGENT = [{ dueDate: "asc" }, { invoiceDate: "asc" }, { id: "asc" }] satisfies Prisma.InvoiceOrderByWithRelationInput[];

export async function listInvoices(
  db: ScopedDb,
  { q, show }: { q: string; show: InvoiceListShow },
  today: Date,
  page: number,
): Promise<{ rows: InvoiceListRow[]; total: number; toReceive: Dec; counts: Record<"unpaid" | "overdue", number> }> {
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.InvoiceWhereInput = {
    AND: [
      shown(show, today),
      q
        ? {
            OR: [
              { number: { contains: q } },
              { billToName: { contains: q } },
              { buyerPoNumber: { contains: q } },
              { order: { number: { contains: q } } },
              { customer: { name: { contains: q } } },
              { customer: { contactPerson: { contains: q } } },
              ...(digits
                ? [{ customer: { phone: { contains: digits } } }, { customer: { whatsappPhone: { contains: digits } } }]
                : []),
            ],
          }
        : {},
    ],
  };
  const [rows, total, sum, unpaid, overdue] = await Promise.all([
    db.invoice.findMany({
      where,
      select: listSelect,
      orderBy: show === "unpaid" || show === "overdue" ? URGENT : NEWEST,
      skip: (page - 1) * INVOICE_PAGE_SIZE,
      take: INVOICE_PAGE_SIZE,
    }),
    db.invoice.count({ where }),
    db.invoice.aggregate({ where: { AND: [where, OPEN] }, _sum: { balanceDue: true } }),
    db.invoice.count({ where: shown("unpaid", today) }),
    db.invoice.count({ where: shown("overdue", today) }),
  ]);
  return { rows, total, toReceive: toDec(sum._sum.balanceDue), counts: { unpaid, overdue } };
}

// ── One invoice ──

const detailSelect = {
  ...listSelect,
  customerId: true,
  orderId: true,
  language: true,
  billToName: true,
  billToAddress: true,
  billToGstin: true,
  billToStateCode: true,
  shipToAddress: true,
  buyerPoNumber: true,
  seller: true,
  notes: true,
  terms: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  updatedAt: true,
  taxType: true,
  placeOfSupply: true,
  subTotal: true,
  discountTotal: true,
  taxableTotal: true,
  cgstTotal: true,
  sgstTotal: true,
  igstTotal: true,
  roundOff: true,
  createdBy: { select: { name: true } },
  customer: {
    select: {
      id: true,
      name: true,
      contactPerson: true,
      phone: true,
      whatsappPhone: true,
      gstin: true,
      address: true,
      city: true,
      pincode: true,
      stateCode: true,
      creditDays: true,
      deletedAt: true,
    },
  },
  order: { select: { id: true, number: true, status: true } },
  items: { orderBy: { sortOrder: "asc" }, include: { item: { select: docItemSelect } } },
  allocations: {
    select: {
      amount: true,
      payment: {
        select: {
          id: true,
          number: true,
          paymentDate: true,
          mode: true,
          status: true,
          orderId: true,
          tdsAmount: true,
          discountAmount: true,
          cheque: { select: { chequeNumber: true, status: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.InvoiceSelect;

export type InvoiceDetail = Prisma.InvoiceGetPayload<{ select: typeof detailSelect }>;

export async function getInvoice(db: ScopedDb | ScopedTx, id: string): Promise<InvoiceDetail | null> {
  return db.invoice.findUnique({ where: { id }, select: detailSelect });
}

/** The invoices before and after this one; for a new one the last of all. In the order of their numbers. */
export async function neighbours(db: ScopedDb | ScopedTx, saved?: { id: string; createdAt: Date }): Promise<Neighbours> {
  const own = { kind: "TAX_INVOICE" } satisfies Prisma.InvoiceWhereInput;
  const select = { number: true, invoiceDate: true };
  const [before, after] = await Promise.all([
    db.invoice.findFirst({
      where: { ...own, ...(saved ? { id: { not: saved.id }, createdAt: { lte: saved.createdAt } } : {}) },
      select,
      orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
    }),
    saved
      ? db.invoice.findFirst({
          where: { ...own, id: { not: saved.id }, createdAt: { gt: saved.createdAt } },
          select,
          orderBy: [{ invoiceDate: "asc" }, { createdAt: "asc" }],
        })
      : null,
  ]);
  return { before, after };
}

// ── The order an invoice is made from ──

const orderSelect = {
  id: true,
  number: true,
  status: true,
  customerId: true,
  buyerPoNumber: true,
  ratesToCheck: true,
  customer: { select: { name: true, deletedAt: true } },
  items: {
    orderBy: { sortOrder: "asc" },
    include: {
      item: { select: docItemSelect },
      invoiceItems: { where: { invoice: { status: "ISSUED" } }, select: { invoiceId: true, qty: true, discountAmount: true } },
    },
  },
} satisfies Prisma.OrderSelect;

/** An order with everything that has been billed of it. For Owner and Accounts. */
export type BillableOrder = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

export async function billableOrder(db: ScopedDb | ScopedTx, id: string): Promise<BillableOrder | null> {
  return db.order.findUnique({ where: { id }, select: orderSelect });
}

/** Writes on the lines of an order how much of them is billed, and that something about the order changed. */
export async function recountBilled(tx: ScopedTx, orderId: string): Promise<void> {
  const lines = await tx.orderItem.findMany({
    where: { orderId },
    select: { id: true, invoicedQty: true, invoiceItems: { where: { invoice: { status: "ISSUED" } }, select: { qty: true } } },
  });
  for (const line of lines) {
    const billed = line.invoiceItems.reduce((sum, { qty }) => sum.plus(toDec(qty)), new D(0));
    if (!billed.equals(toDec(line.invoicedQty))) {
      await tx.orderItem.update({ where: { id: line.id }, data: { invoicedQty: billed.toFixed(3) } });
    }
  }
  // A colleague who has the order open in a form is told that it changed.
  await tx.order.updateMany({ where: { id: orderId }, data: { updatedAt: new Date() } });
}

export async function orderInvoices(db: ScopedDb, orderId: string): Promise<InvoiceListRow[]> {
  return db.invoice.findMany({ where: { orderId }, select: listSelect, orderBy: [{ createdAt: "asc" }] });
}

/** The invoices that keep an order from being cancelled. */
export async function liveInvoices(db: ScopedDb | ScopedTx, orderId: string): Promise<{ number: string }[]> {
  return db.invoice.findMany({ where: { orderId, status: "ISSUED" }, select: { number: true }, orderBy: { createdAt: "asc" } });
}

// ── A customer ──

export async function customerInvoices(db: ScopedDb, customerId: string, take = 50): Promise<InvoiceListRow[]> {
  return db.invoice.findMany({ where: { customerId }, select: listSelect, orderBy: NEWEST, take });
}

export async function oldDues(db: ScopedDb, customerId: string) {
  return db.invoice.findMany({
    where: { customerId, kind: "OPENING_BALANCE" },
    select: { ...listSelect, cancelReason: true, updatedAt: true },
    orderBy: [{ status: "asc" }, { invoiceDate: "asc" }, { createdAt: "asc" }],
  });
}

/** What a customer owes in all, and how much of it is overdue. Sales sees this too, but no invoice (default 27). */
export async function owedBy(db: ScopedDb, customerId: string, today: Date): Promise<{ total: Dec; overdue: Dec }> {
  const [all, late] = await Promise.all([
    db.invoice.aggregate({ where: { customerId, ...OPEN }, _sum: { balanceDue: true } }),
    db.invoice.aggregate({ where: { customerId, ...shown("overdue", today) }, _sum: { balanceDue: true } }),
  ]);
  return { total: toDec(all._sum.balanceDue), overdue: toDec(late._sum.balanceDue) };
}

/** What was billed to a customer in this financial year; old bills don't count as sales (default 25). */
export async function billedThisYear(db: ScopedDb, customerId: string, today: Date): Promise<Dec> {
  const { _sum } = await db.invoice.aggregate({
    where: { customerId, kind: "TAX_INVOICE", status: "ISSUED", invoiceDate: { gte: yearStart(today) } },
    _sum: { grandTotal: true },
  });
  return toDec(_sum.grandTotal);
}

const yearStart = (today: Date) => new Date(Date.UTC(2000 + Number(financialYear(today).slice(0, 2)), 3, 1));

/** Bills that keep a customer from being deleted. */
export async function openInvoices(db: ScopedDb, customerId: string): Promise<{ number: string }[]> {
  return db.invoice.findMany({ where: { customerId, ...OPEN }, select: { number: true }, orderBy: URGENT });
}

/** The due date of a customer's invoice: their credit days, or the usual ones. */
export const dueDateFor = (invoiceDate: Date, creditDays: number | null, usual: number): Date => addDays(invoiceDate, creditDays ?? usual);
