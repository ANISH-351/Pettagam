import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { formatDate } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import { buyerHas } from "../money/ageing";
import { daysOverdue } from "../invoices/status";
import { isFreeFor } from "./advance";
import type { PaymentListShow } from "./list-url";
import { heldOrderSelect, OLDEST_BILL, orderStanding, unusedMoney } from "./settle";

// ── The advances on an order ──

const receiptSelect = {
  id: true,
  number: true,
  paymentDate: true,
  mode: true,
  amount: true,
  status: true,
  reference: true,
  note: true,
  cancelReason: true,
  createdBy: { select: { name: true } },
  allocations: { select: { amount: true, invoice: { select: { id: true, number: true } } }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.PaymentSelect;

export type Receipt = Prisma.PaymentGetPayload<{ select: typeof receiptSelect }>;

/** The advances on an order, cancelled ones too; the newest first. For Owner and Accounts. */
export async function orderReceipts(db: ScopedDb, orderId: string): Promise<Receipt[]> {
  return db.payment.findMany({
    where: { orderId },
    select: receiptSelect,
    orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
}

// ── The list ──

export const PAYMENT_PAGE_SIZE = 20;

const listSelect = {
  id: true,
  number: true,
  paymentDate: true,
  mode: true,
  amount: true,
  tdsAmount: true,
  discountAmount: true,
  unallocated: true,
  status: true,
  reference: true,
  customer: { select: { id: true, name: true, deletedAt: true } },
  order: { select: { id: true, number: true } },
  allocations: { select: { invoice: { select: { id: true, number: true } } }, orderBy: { invoice: { invoiceDate: "asc" } } },
} satisfies Prisma.PaymentSelect;

export type PaymentRow = Prisma.PaymentGetPayload<{ select: typeof listSelect }>;

/** Newest first. The id only settles a tie, so pages never overlap. */
const NEWEST = [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.PaymentOrderByWithRelationInput[];

const VALID = { status: { notIn: ["CANCELLED", "BOUNCED"] } } satisfies Prisma.PaymentWhereInput;

function shown(show: PaymentListShow): Prisma.PaymentWhereInput {
  switch (show) {
    case "all":
      return {};
    case "cash":
      return { ...VALID, mode: "CASH" };
    case "upi":
      return { ...VALID, mode: "UPI" };
    case "bank":
      return { ...VALID, mode: "BANK_TRANSFER" };
    case "advance":
      return { status: "CLEARED", unallocated: { gt: 0 } };
    case "cancelled":
      return { status: "CANCELLED" };
  }
}

/** `received` adds up what counts of the whole list, not only of this page. */
export async function listPayments(
  db: ScopedDb,
  { q, show }: { q: string; show: PaymentListShow },
  page: number,
): Promise<{ rows: PaymentRow[]; total: number; received: Dec }> {
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.PaymentWhereInput = {
    AND: [
      shown(show),
      q
        ? {
            OR: [
              { number: { contains: q } },
              { reference: { contains: q } },
              { customer: { name: { contains: q } } },
              { customer: { contactPerson: { contains: q } } },
              { allocations: { some: { invoice: { number: { contains: q } } } } },
              ...(digits
                ? [{ customer: { phone: { contains: digits } } }, { customer: { whatsappPhone: { contains: digits } } }]
                : []),
            ],
          }
        : {},
    ],
  };
  const [rows, total, sum] = await Promise.all([
    db.payment.findMany({ where, select: listSelect, orderBy: NEWEST, skip: (page - 1) * PAYMENT_PAGE_SIZE, take: PAYMENT_PAGE_SIZE }),
    db.payment.count({ where }),
    db.payment.aggregate({ where: { AND: [where, VALID] }, _sum: { amount: true } }),
  ]);
  return { rows, total, received: toDec(sum._sum.amount) };
}

export async function customerPayments(db: ScopedDb, customerId: string, take = 50): Promise<PaymentRow[]> {
  return db.payment.findMany({ where: { customerId }, select: listSelect, orderBy: NEWEST, take });
}

// ── One receipt ──

const detailSelect = {
  ...listSelect,
  customerId: true,
  orderId: true,
  note: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  order: { select: { id: true, ...heldOrderSelect } },
  allocations: {
    select: {
      amount: true,
      invoice: { select: { id: true, number: true, invoiceDate: true, grandTotal: true, balanceDue: true } },
    },
    orderBy: { invoice: { invoiceDate: "asc" } },
  },
} satisfies Prisma.PaymentSelect;

export type PaymentDetail = Prisma.PaymentGetPayload<{ select: typeof detailSelect }>;

export async function getPayment(db: ScopedDb | ScopedTx, id: string): Promise<PaymentDetail | null> {
  return db.payment.findUnique({ where: { id }, select: detailSelect });
}

/** The bills a cancelled receipt had paid, from its history: to record it again. */
export async function billsOfCancelled(db: ScopedDb, paymentId: string): Promise<string[]> {
  const entry = await db.activityLog.findFirst({
    where: { entityType: "payment", entityId: paymentId, action: "status" },
    select: { meta: true },
    orderBy: { createdAt: "desc" },
  });
  const meta = entry?.meta;
  const bills = meta && typeof meta === "object" && !Array.isArray(meta) ? meta.bills : null;
  return Array.isArray(bills) ? bills.filter((id): id is string => typeof id === "string") : [];
}

// ── Bills to choose from. Plain text, ready for the browser. ──

const billSelect = {
  id: true,
  kind: true,
  number: true,
  status: true,
  invoiceDate: true,
  dueDate: true,
  grandTotal: true,
  balanceDue: true,
  givenAt: true,
  orderId: true,
} satisfies Prisma.InvoiceSelect;

type BillRow = Prisma.InvoiceGetPayload<{ select: typeof billSelect }>;

export type BillOption = {
  id: string;
  number: string;
  isOldBill: boolean;
  /** "12-11-2026" */
  date: string;
  dueDate: string;
  daysOverdue: number;
  total: string;
  /** Still to pay; for a receipt that is on the bill already, without that receipt. */
  left: string;
  /** false: the buyer doesn't have this invoice yet. */
  given: boolean;
};

const toOption = (bill: BillRow, today: Date, own: MoneyValue = 0): BillOption => ({
  id: bill.id,
  number: bill.number,
  isOldBill: bill.kind === "OPENING_BALANCE",
  date: formatDate(bill.invoiceDate),
  dueDate: formatDate(bill.dueDate),
  daysOverdue: daysOverdue(bill, today),
  total: bill.grandTotal.toFixed(2),
  left: toDec(bill.balanceDue).plus(toDec(own)).toFixed(2),
  given: buyerHas(bill),
});

/** A customer's open bills, the oldest first. */
export async function openBills(db: ScopedDb | ScopedTx, customerId: string): Promise<BillRow[]> {
  return db.invoice.findMany({
    where: { customerId, status: "ISSUED", balanceDue: { gt: 0 } },
    select: billSelect,
    orderBy: OLDEST_BILL,
  });
}

export type Held = {
  /** Can go on any bill. */
  free: string;
  /** Belongs to orders that aren't billed yet. */
  forOrders: string;
  orders: string[];
};

/** Money we hold for a customer that is on no bill. */
export async function heldFor(db: ScopedDb, customerId: string): Promise<Held> {
  const held = await unusedMoney(db, customerId);
  const sum = (rows: typeof held) => rows.reduce((total, { unallocated }) => total.plus(toDec(unallocated)), new D(0)).toFixed(2);
  const bound = held.filter((one) => !isFreeFor(null, one));
  return {
    free: sum(held.filter((one) => isFreeFor(null, one))),
    forOrders: sum(bound),
    orders: [...new Set(bound.map(({ order }) => order!.number))],
  };
}

export type CustomerBills = { bills: BillOption[]; held: Held };

/** What the payment form shows once the customer is known. */
export async function customerBills(db: ScopedDb, customerId: string, today: Date): Promise<CustomerBills> {
  const [bills, held] = await Promise.all([openBills(db, customerId), heldFor(db, customerId)]);
  return { bills: bills.map((bill) => toOption(bill, today)), held };
}

/** May the money of this receipt go on that bill? The advance of an open order stays with the bills of that order. */
export const mayPay = (payment: Pick<PaymentDetail, "orderId" | "order">, bill: { orderId: string | null }): boolean =>
  isFreeFor(bill.orderId, { orderId: payment.orderId, order: orderStanding(payment.order) });

/** The bills a receipt can pay: those it is on, and the open ones. */
export async function billsForPayment(db: ScopedDb | ScopedTx, payment: PaymentDetail): Promise<(BillRow & { own: Dec })[]> {
  const mine = new Map(payment.allocations.map(({ invoice, amount }) => [invoice.id, toDec(amount)]));
  const bills = await db.invoice.findMany({
    where: {
      customerId: payment.customerId,
      status: "ISSUED",
      OR: [{ balanceDue: { gt: 0 } }, { id: { in: [...mine.keys()] } }],
    },
    select: billSelect,
    orderBy: OLDEST_BILL,
  });
  return bills
    .filter((bill) => mine.has(bill.id) || mayPay(payment, bill))
    .map((bill) => ({ ...bill, own: mine.get(bill.id) ?? new D(0) }));
}

/** For "Choose bills": the bills as if this receipt weren't on them yet, and what each has of it. */
export async function billChoice(db: ScopedDb, payment: PaymentDetail, today: Date) {
  const bills = await billsForPayment(db, payment);
  return {
    bills: bills.map((bill) => toOption(bill, today, bill.own)),
    now: bills.flatMap(({ id, own }) => (own.isZero() ? [] : [{ id, amount: own.toFixed(2) }])),
  };
}
