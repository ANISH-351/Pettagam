import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";

// Which bills a payment closes (plans/09-payments.md, defaults 3 to 5). The form shows it while the person
// types, and the server checks the same rules again. A buyer may keep back TDS, or a small discount: both
// settle a bill like money does, but only money that really came can stay as an advance.

export type OpenBill = {
  id: string;
  /** What is still to pay on it. */
  left: MoneyValue;
  /** The whole bill. */
  total: MoneyValue;
};

/** A bill the person ticked; `amount` null = as much as fits. */
export type Ticked = { id: string; amount: Dec | null };

export type Shares = {
  /** What each bill gets; bills that get nothing aren't in it. */
  shares: Map<string, Dec>;
  /** What no bill takes. Below zero when more was typed on the bills than there is. */
  over: Dec;
};

const ZERO = new D(0);
const sum = (values: Iterable<Dec>) => [...values].reduce((total, value) => total.plus(value), ZERO);

/**
 * Shares money out over the bills, in the sequence they are given (the oldest first). Without `picks` over all
 * of them; with it over the ticked ones, where a typed amount stays as it was typed.
 */
export function shareOut(money: MoneyValue, bills: readonly OpenBill[], picks: readonly Ticked[] | null): Shares {
  const typed = new Map((picks ?? []).flatMap(({ id, amount }) => (amount ? [[id, amount] as const] : [])));
  const chosen = picks ? bills.filter(({ id }) => picks.some((pick) => pick.id === id)) : bills;
  const shares = new Map<string, Dec>();
  let over = toDec(money);
  for (const { id } of chosen) {
    const amount = typed.get(id);
    if (!amount) continue;
    over = over.minus(amount);
    if (!amount.isZero()) shares.set(id, amount);
  }
  for (const { id, left } of chosen) {
    if (typed.has(id)) continue;
    const amount = D.min(over, toDec(left));
    if (amount.lessThanOrEqualTo(0)) continue;
    over = over.minus(amount);
    shares.set(id, amount);
  }
  return { shares, over };
}

/**
 * What a receipt pays now, as ticks to start from. Amounts that come out by themselves aren't typed ones: when
 * one bill is taken away, its money then moves on to the others.
 */
export function ticksFrom(money: MoneyValue, bills: readonly OpenBill[], now: readonly { id: string; amount: string }[]): Ticked[] {
  const ticks = now.map(({ id }) => ({ id, amount: null }));
  const { shares } = shareOut(money, bills, ticks);
  return now.every(({ id, amount }) => shares.get(id)?.equals(amount)) ? ticks : now.map(({ id, amount }) => ({ id, amount: toDec(amount) }));
}

export type ShareProblem = "moreThanOpen" | "moreThanMoney" | "deductionWithoutBill";

/** What is wrong with the amounts on the bills, or null. */
export function shareProblem(
  { amount, tds, discount }: { amount: MoneyValue; tds: MoneyValue; discount: MoneyValue },
  shares: ReadonlyMap<string, Dec>,
  bills: readonly Omit<OpenBill, "total">[],
): ShareProblem | null {
  const deducted = toDec(tds).plus(toDec(discount));
  const used = sum(shares.values());
  for (const [id, share] of shares) {
    const bill = bills.find((one) => one.id === id);
    if (!bill || share.greaterThan(toDec(bill.left))) return "moreThanOpen";
  }
  if (used.greaterThan(toDec(amount).plus(deducted))) return "moreThanMoney";
  return used.lessThan(deducted) ? "deductionWithoutBill" : null;
}

/** A shortfall up to this part of the bills may be TDS or a discount, so it is worth asking. */
const SMALL_PART = 0.1;

export type Draft = {
  bills: readonly OpenBill[];
  picks: readonly Ticked[] | null;
  amount: MoneyValue;
  tds: MoneyValue;
  discount: MoneyValue;
  /** What the person said about the rest of the chosen bills; null = it is still open. */
  restIs: "TDS" | "DISCOUNT" | null;
};

export type Outcome = Shares & {
  tds: Dec;
  discount: Dec;
  /** What the chosen bills lack before TDS or a discount takes care of it. */
  short: Dec;
  /** Only a bit is missing: ask what it is. */
  ask: boolean;
};

/** Everything the form shows about the bills, for what is typed in it now. */
export function workOut({ bills, picks, amount, tds, discount, restIs }: Draft): Outcome {
  const money = toDec(amount);
  const typed = { tds: restIs === "TDS" ? ZERO : toDec(tds), discount: restIs === "DISCOUNT" ? ZERO : toDec(discount) };
  const first = shareOut(money.plus(typed.tds).plus(typed.discount), bills, picks);

  const chosen = bills.filter(({ id }) => (picks ? picks.some((pick) => pick.id === id) : first.shares.has(id)));
  const short = chosen.reduce((rest, { id, left }) => rest.plus(toDec(left)).minus(first.shares.get(id) ?? ZERO), ZERO);
  const ofBills = sum(chosen.map(({ total }) => toDec(total)));
  const ask = !money.isZero() && short.greaterThan(0) && first.over.greaterThanOrEqualTo(0) && short.lessThanOrEqualTo(ofBills.times(SMALL_PART));
  if (!restIs || !ask) return { ...first, ...typed, short, ask };

  // The rest closes the chosen bills, so amounts typed on them no longer count.
  const all = shareOut(money.plus(typed.tds).plus(typed.discount).plus(short), bills, picks && picks.map(({ id }) => ({ id, amount: null })));
  return { ...all, ...typed, [restIs === "TDS" ? "tds" : "discount"]: short, short, ask };
}

/** Free money of several receipts on several bills: the oldest receipt pays the oldest bill. */
export function shareHeld(
  held: readonly { id: string; free: MoneyValue }[],
  bills: readonly OpenBill[],
): { paymentId: string; invoiceId: string; amount: Dec }[] {
  const open = new Map(bills.map(({ id, left }) => [id, toDec(left)]));
  return held.flatMap(({ id: paymentId, free }) => {
    const { shares } = shareOut(free, bills.map((bill) => ({ ...bill, left: open.get(bill.id)! })), null);
    return [...shares].map(([invoiceId, amount]) => {
      open.set(invoiceId, open.get(invoiceId)!.minus(amount));
      return { paymentId, invoiceId, amount };
    });
  });
}
