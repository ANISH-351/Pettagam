import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";

// The advance on an order (plans/07-orders.md, defaults 19 to 23).

type Receipt = { amount: MoneyValue; status: PaymentStatus };

/**
 * Money we have, or a cheque that may still clear; not a cancelled receipt or a bounced cheque. A cheque counts
 * on bills and as an advance as soon as it is recorded (PHASE1_PLAN.md §3, Q2; plans/10-cheques.md, Q2).
 */
const COUNTING = ["CLEARED", "PENDING"] as const satisfies readonly PaymentStatus[];
/** The same, for the database. */
export const IT_COUNTS = { status: { in: [...COUNTING] } };
export const counts = ({ status }: Pick<Receipt, "status">): boolean => COUNTING.some((one) => one === status);

export function advanceOf(total: MoneyValue, receipts: readonly Receipt[]): { received: Dec; left: Dec; over: Dec } {
  const received = receipts.filter(counts).reduce((sum, { amount }) => sum.plus(toDec(amount)), new D(0));
  const left = toDec(total).minus(received);
  return {
    received,
    left: left.isNegative() ? new D(0) : left,
    // The order became smaller after the advance: the rest counts for the next bill.
    over: left.isNegative() ? left.negated() : new D(0),
  };
}

export const QUICK_SHARES = [25, 50, 100] as const;

/**
 * Amounts for one tap: 25% and 50% of the order in whole rupees, and all that is left. Those that are
 * more than what is left aren't offered.
 */
export function quickAmounts(total: MoneyValue, left: MoneyValue): { share: (typeof QUICK_SHARES)[number]; amount: string }[] {
  const rest = toDec(left);
  if (rest.isZero()) return [];
  return QUICK_SHARES.flatMap((share) => {
    const amount = share === 100 ? rest : toDec(total).times(share).dividedBy(100).toDecimalPlaces(0);
    return amount.isZero() || amount.greaterThan(rest) || (share !== 100 && amount.equals(rest)) ? [] : [{ share, amount: amount.toFixed(2) }];
  });
}

// ── Taking advances off an invoice (plans/08-invoices.md, Q4 and defaults 14 to 16) ──

type Holding = {
  id: string;
  orderId: string | null;
  unallocated: MoneyValue;
  /** The order it was paid for, and whether something of it is still to be billed. */
  order: { status: OrderStatus; allBilled: boolean } | null;
};

/** The advance of another open order stays with that order; what was left over from a finished one is free. */
export const isFreeFor = (orderId: string | null, { orderId: from, order }: Pick<Holding, "orderId" | "order">): boolean =>
  !order || from === orderId || order.status === "CANCELLED" || order.status === "COMPLETED" || order.allBilled;

/** As much as fits: first the advance of this order, then the others, each in the given sequence. */
export function takeAdvances(due: MoneyValue, orderId: string | null, holdings: readonly Holding[]): { paymentId: string; amount: Dec }[] {
  const own = holdings.filter((one) => one.orderId !== null && one.orderId === orderId);
  const others = holdings.filter((one) => !own.includes(one) && isFreeFor(orderId, one));
  let open = toDec(due);
  return [...own, ...others].flatMap(({ id, unallocated }) => {
    const amount = D.min(open, toDec(unallocated));
    if (amount.lessThanOrEqualTo(0)) return [];
    open = open.minus(amount);
    return [{ paymentId: id, amount }];
  });
}
