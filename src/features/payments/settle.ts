import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { financialYear, todayIST } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";
import { logActivity, type Changes } from "@/server/activity-log";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import { isFreeFor, IT_COUNTS, takeAdvances } from "./advance";
import { shareHeld, shareProblem } from "./allocate";

// What is paid on an invoice and what is left (plans/08-invoices.md §4). Everything that moves money
// between receipts and invoices goes through this file. TDS and discounts settle a bill like money does
// (plans/09-payments.md), but never become an advance: a receipt's `unallocated` is only money that came. A cheque
// counts from the day it is recorded until it bounces (plans/10-cheques.md).

/**
 * A transaction in which nobody else of this company bills, or moves money. The invoice counter is
 * locked first, before anything is read: what is read after it is what the others left behind. So two
 * people can't use the same advance twice, bill the same goods twice, or get dates and numbers mixed up.
 */
export async function moneyTransaction<T>({ db, user }: AppContext, work: (tx: ScopedTx) => Promise<T>): Promise<T> {
  const { companyId } = user;
  // There has to be a row to lock; a missing one means "start at 1" (server/numbering.ts).
  await db.documentSequence.createMany({
    data: [{ companyId, docType: "INVOICE", financialYear: financialYear(todayIST()), nextNumber: 1 }],
    skipDuplicates: true,
  });
  return db.$transaction(
    async (tx) => {
      await lockMoney(tx, companyId);
      return work(tx);
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

/** The lock itself, for a transaction that was started elsewhere (undoing an import). */
export const lockMoney = (tx: ScopedTx, companyId: string) =>
  tx.$queryRaw`SELECT id FROM DocumentSequence WHERE companyId = ${companyId} AND docType = 'INVOICE' FOR UPDATE`;

/** Writes on the invoice what its receipts add up to. */
export async function recount(tx: ScopedTx, invoiceId: string): Promise<{ amountPaid: Dec; balanceDue: Dec }> {
  const [invoice, paid] = await Promise.all([
    tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, select: { grandTotal: true } }),
    tx.paymentAllocation.aggregate({ where: { invoiceId, payment: IT_COUNTS }, _sum: { amount: true } }),
  ]);
  const amountPaid = toDec(paid._sum.amount);
  const balanceDue = toDec(invoice.grandTotal).minus(amountPaid);
  // Only the money changed, not the invoice: updatedAt stays, so nobody's open form is refused for it.
  await tx.$executeRaw`UPDATE Invoice SET amountPaid = ${amountPaid.toFixed(2)}, balanceDue = ${balanceDue.toFixed(2)} WHERE id = ${invoiceId}`;
  return { amountPaid, balanceDue };
}

async function allocate(tx: ScopedTx, companyId: string, paymentId: string, invoiceId: string, amount: Dec) {
  await tx.paymentAllocation.create({ data: { companyId, paymentId, invoiceId, amount: amount.toFixed(2) } });
  await tx.payment.update({ where: { id: paymentId }, data: { unallocated: { decrement: amount.toFixed(2) } } });
}

/** Tells whether the advance of an order is needed there still (advance.ts, isFreeFor). */
export const heldOrderSelect = { number: true, status: true, items: { select: { qty: true, invoicedQty: true } } } as const;
type HeldOrder = { number: string; status: OrderStatus; items: { qty: Prisma.Decimal; invoicedQty: Prisma.Decimal }[] };

export const orderStanding = (order: HeldOrder | null) =>
  order && {
    number: order.number,
    status: order.status,
    allBilled: order.items.every((line) => line.invoicedQty.greaterThanOrEqualTo(line.qty)),
  };

/** Receipts of a customer with money that is on no invoice yet; the oldest first. */
export async function unusedMoney(db: ScopedDb | ScopedTx, customerId: string) {
  const held = await db.payment.findMany({
    where: { customerId, ...IT_COUNTS, unallocated: { gt: 0 } },
    select: { id: true, number: true, orderId: true, unallocated: true, order: { select: heldOrderSelect } },
    orderBy: [{ paymentDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  return held.map(({ order, ...payment }) => ({ ...payment, order: orderStanding(order) }));
}

/** How much a new invoice could take off, whatever its total; for the form. With `invoiceId` also what that one has. */
export async function moneyFor(
  db: ScopedDb,
  { customerId, orderId, invoiceId }: { customerId: string; orderId: string | null; invoiceId?: string },
): Promise<Dec> {
  const [held, own] = await Promise.all([
    unusedMoney(db, customerId),
    invoiceId ? db.paymentAllocation.aggregate({ where: { invoiceId }, _sum: { amount: true } }) : null,
  ]);
  const everything = held.reduce((sum, { unallocated }) => sum.plus(toDec(unallocated)), new D(0));
  return takeAdvances(everything, orderId, held).reduce((sum, { amount }) => sum.plus(amount), toDec(own?._sum.amount));
}

/** Takes the advance of the order off the invoice, then other money held for this customer. Returns how much. */
export async function settleWithAdvances(
  tx: ScopedTx,
  invoice: { id: string; companyId: string; customerId: string; orderId: string | null; grandTotal: MoneyValue },
): Promise<Dec> {
  const taken = takeAdvances(invoice.grandTotal, invoice.orderId, await unusedMoney(tx, invoice.customerId));
  for (const { paymentId, amount } of taken) await allocate(tx, invoice.companyId, paymentId, invoice.id, amount);
  return (await recount(tx, invoice.id)).amountPaid;
}

/**
 * The receipt that put TDS or a discount on this invoice, if there is one. Both belong to that one bill, so it
 * can't be changed or cancelled before the receipt is cancelled (plans/09-payments.md, default 10).
 */
export async function deductionOn(tx: ScopedTx, invoiceId: string): Promise<string | null> {
  const found = await tx.paymentAllocation.findFirst({
    where: { invoiceId, payment: { OR: [{ tdsAmount: { gt: 0 } }, { discountAmount: { gt: 0 } }] } },
    select: { payment: { select: { number: true } } },
  });
  return found?.payment.number ?? null;
}

/** Gives the money on an invoice back to its receipts, for the next invoice. Not when deductionOn() finds one. */
export async function freeInvoice(tx: ScopedTx, invoiceId: string): Promise<void> {
  const taken = await tx.paymentAllocation.findMany({ where: { invoiceId }, select: { paymentId: true, amount: true } });
  for (const { paymentId, amount } of taken) {
    await tx.payment.update({ where: { id: paymentId }, data: { unallocated: { increment: amount } } });
  }
  await tx.paymentAllocation.deleteMany({ where: { invoiceId } });
  await recount(tx, invoiceId);
}

type Who = { companyId: string; userId: string };
type Paid = { id: string; number: string; amountPaid: MoneyValue; customer: { name: string } };

/** The history of the invoice also says when money was put on it, or taken away again. */
const logPaid = (tx: ScopedTx, who: Who, invoice: Paid, now: Dec, receipt: string) =>
  logActivity(tx, {
    ...who,
    entityType: "invoice",
    entityId: invoice.id,
    entityLabel: `${invoice.number} · ${invoice.customer.name}`,
    action: "update",
    changes: { amountPaid: [toDec(invoice.amountPaid).toFixed(2), now.toFixed(2)], receipt: [null, receipt] },
  });

/** The bill that is paid first: the one with the oldest bill date. */
export const OLDEST_BILL = [{ invoiceDate: "asc" }, { createdAt: "asc" }, { id: "asc" }] satisfies Prisma.InvoiceOrderByWithRelationInput[];

const paidSelect = { id: true, number: true, amountPaid: true, balanceDue: true, customer: { select: { name: true } } } as const;

/** In the history of a receipt: what a bill gets of it. */
export const billField = (number: string) => `bill:${number}`;

/**
 * Puts a receipt on these bills, and takes it off all others. Everything was checked before (allocate.ts,
 * shareProblem). Returns what changed, by bill, for the history of the receipt.
 */
export async function setBills(
  tx: ScopedTx,
  who: Who,
  payment: { id: string; number: string },
  shares: ReadonlyMap<string, Dec>,
): Promise<Changes> {
  const now = await tx.paymentAllocation.findMany({ where: { paymentId: payment.id }, select: { invoiceId: true, amount: true } });
  const invoices = await tx.invoice.findMany({
    where: { id: { in: [...new Set([...now.map(({ invoiceId }) => invoiceId), ...shares.keys()])] } },
    select: paidSelect,
    orderBy: OLDEST_BILL,
  });
  const changes: Changes = {};
  for (const invoice of invoices) {
    const before = toDec(now.find(({ invoiceId }) => invoiceId === invoice.id)?.amount);
    const after = shares.get(invoice.id) ?? new D(0);
    if (before.equals(after)) continue;
    if (!before.isZero()) {
      await tx.paymentAllocation.deleteMany({ where: { paymentId: payment.id, invoiceId: invoice.id } });
      await tx.payment.update({ where: { id: payment.id }, data: { unallocated: { increment: before.toFixed(2) } } });
    }
    if (!after.isZero()) await allocate(tx, who.companyId, payment.id, invoice.id, after);
    const { amountPaid } = await recount(tx, invoice.id);
    await logPaid(tx, who, invoice, amountPaid, payment.number);
    changes[billField(invoice.number)] = [before.isZero() ? null : before.toFixed(2), after.isZero() ? null : after.toFixed(2)];
  }
  return changes;
}

/**
 * Free money of a customer goes on their open bills, the oldest first (default 9). Returns the receipts that
 * paid something, with what changed on each.
 */
export async function spendHeldMoney(tx: ScopedTx, who: Who, customerId: string) {
  const [held, bills] = await Promise.all([
    unusedMoney(tx, customerId),
    tx.invoice.findMany({
      where: { customerId, status: "ISSUED", balanceDue: { gt: 0 } },
      select: { id: true, balanceDue: true, grandTotal: true },
      orderBy: OLDEST_BILL,
    }),
  ]);
  const free = held.filter((one) => isFreeFor(null, one));
  const plan = shareHeld(
    free.map(({ id, unallocated }) => ({ id, free: unallocated })),
    bills.map(({ id, balanceDue, grandTotal }) => ({ id, left: balanceDue, total: grandTotal })),
  );
  const done: { payment: { id: string; number: string }; changes: Changes }[] = [];
  for (const payment of free) {
    const own = plan.filter(({ paymentId }) => paymentId === payment.id);
    if (own.length === 0) continue;
    // What it pays already stays; more on the same bill is added to it.
    const now = await tx.paymentAllocation.findMany({ where: { paymentId: payment.id }, select: { invoiceId: true, amount: true } });
    const shares = new Map(now.map(({ invoiceId, amount }) => [invoiceId, toDec(amount)]));
    for (const { invoiceId, amount } of own) shares.set(invoiceId, amount.plus(shares.get(invoiceId) ?? 0));
    done.push({ payment, changes: await setBills(tx, who, payment, shares) });
  }
  return done;
}

/** An advance for an order that is billed already goes to its open invoices, the oldest first. Returns their numbers. */
export async function payOpenInvoices(
  tx: ScopedTx,
  who: Who,
  payment: { id: string; number: string; orderId: string; amount: MoneyValue },
): Promise<string[]> {
  const open = await tx.invoice.findMany({
    where: { orderId: payment.orderId, status: "ISSUED", balanceDue: { gt: 0 } },
    select: paidSelect,
    orderBy: OLDEST_BILL,
  });
  let left = toDec(payment.amount);
  const numbers: string[] = [];
  for (const invoice of open) {
    const amount = D.min(left, toDec(invoice.balanceDue));
    if (amount.lessThanOrEqualTo(0)) break;
    left = left.minus(amount);
    await allocate(tx, who.companyId, payment.id, invoice.id, amount);
    const { amountPaid } = await recount(tx, invoice.id);
    await logPaid(tx, who, invoice, amountPaid, payment.number);
    numbers.push(invoice.number);
  }
  return numbers;
}

/** What a receipt pays now. A bounced cheque remembers it, for the case that it is deposited again. */
export async function billsOf(tx: ScopedTx, paymentId: string): Promise<{ id: string; amount: string }[]> {
  const rows = await tx.paymentAllocation.findMany({
    where: { paymentId },
    select: { invoiceId: true, amount: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(({ invoiceId, amount }) => ({ id: invoiceId, amount: amount.toFixed(2) }));
}

type Whole = { id: string; number: string; customerId: string; amount: MoneyValue; tdsAmount: MoneyValue; discountAmount: MoneyValue };

/**
 * A bounced cheque that counts again goes back on the bills it had, as far as they are still open; the rest stays as an
 * advance. Null when its TDS or discount no longer fits on them: these can't become an advance.
 */
export async function putBack(tx: ScopedTx, who: Who, payment: Whole, bills: readonly { id: string; amount: string }[]): Promise<Changes | null> {
  const open = await tx.invoice.findMany({
    where: { id: { in: bills.map(({ id }) => id) }, customerId: payment.customerId, status: "ISSUED" },
    select: { id: true, balanceDue: true },
  });
  const shares = new Map(
    bills.flatMap(({ id, amount }) => {
      const share = D.min(toDec(amount), toDec(open.find((bill) => bill.id === id)?.balanceDue));
      return share.greaterThan(0) ? [[id, share] as const] : [];
    }),
  );
  const money = { amount: payment.amount, tds: payment.tdsAmount, discount: payment.discountAmount };
  if (shareProblem(money, shares, open.map(({ id, balanceDue }) => ({ id, left: balanceDue })))) return null;
  const whole = toDec(money.amount).plus(toDec(money.tds)).plus(toDec(money.discount));
  // It counts again before its bills are added up.
  await tx.payment.update({ where: { id: payment.id }, data: { status: "PENDING", clearedOn: null, unallocated: whole.toFixed(2) } });
  return setBills(tx, who, payment, shares);
}

/** Takes a receipt that is cancelled, or a cheque that bounced, off the invoices it paid, which are open again. */
export async function takeOffInvoices(
  tx: ScopedTx,
  who: Who,
  payment: { id: string; number: string },
): Promise<{ invoices: string[]; ids: string[] }> {
  const used = await tx.paymentAllocation.findMany({
    where: { paymentId: payment.id },
    select: { invoice: { select: paidSelect } },
    orderBy: { createdAt: "asc" },
  });
  await tx.paymentAllocation.deleteMany({ where: { paymentId: payment.id } });
  for (const { invoice } of used) {
    const { amountPaid } = await recount(tx, invoice.id);
    await logPaid(tx, who, invoice, amountPaid, payment.number);
  }
  return { invoices: used.map(({ invoice }) => invoice.number), ids: used.map(({ invoice }) => invoice.id) };
}
