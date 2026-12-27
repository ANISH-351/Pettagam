import { addMonths, startOfMonth } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";

// Money received by month: the card on Home and the last bar of the chart are the same sum
// (plans/11-dashboard.md, defaults 3 and 12).

export const CHART_MONTHS = 6;

/** The first days of the last so many months, the oldest first; the last one is this month. */
export const lastMonths = (today: Date, count: number): Date[] =>
  Array.from({ length: count }, (_, index) => addMonths(startOfMonth(today), index + 1 - count));

export type MonthSum = { month: Date; amount: Dec };

/** A month without money is there too, with 0. */
export function sumByMonth(rows: readonly { day: Date; amount: MoneyValue }[], months: readonly Date[]): MonthSum[] {
  const sums = new Map(months.map((month) => [month.getTime(), new D(0)]));
  for (const { day, amount } of rows) {
    const key = startOfMonth(day).getTime();
    const sum = sums.get(key);
    if (sum) sums.set(key, sum.plus(toDec(amount)));
  }
  return months.map((month) => ({ month, amount: sums.get(month.getTime())! }));
}

/** What the numbers above the bars are counted in: one for all of them, chosen by the largest. */
const UNITS = { crore: 10_000_000, lakh: 100_000, thousand: 1000, rupee: 1 } as const;
export type Unit = keyof typeof UNITS;

export function unitFor(largest: MoneyValue): Unit {
  const amount = toDec(largest);
  return (Object.keys(UNITS) as Unit[]).find((unit) => amount.greaterThanOrEqualTo(UNITS[unit])) ?? "rupee";
}

/** 7,19,298 in lakhs → "7.2". A little money never looks like none: "<0.1". */
export function shortAmount(value: MoneyValue, unit: Unit): string {
  const amount = toDec(value);
  const short = amount.div(UNITS[unit]).toDecimalPlaces(1);
  return short.isZero() && !amount.isZero() ? "<0.1" : short.toString();
}
