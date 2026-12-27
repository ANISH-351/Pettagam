import type { ValuesOf } from "@/features/messages/placeholders";
import type { PaymentMode } from "@/generated/prisma/enums";
import { addDays, formatDate, parseISODate, toISODate } from "@/lib/dates";
import { D, formatMoney, toDec, type Dec, type MoneyValue } from "@/lib/money";

// One day in numbers, for the owner (plans/11-dashboard.md, defaults 13 to 18).

export const SUMMARY_DAYS = ["today", "yesterday"] as const;
export type SummaryDay = (typeof SUMMARY_DAYS)[number];

export const dayOf = (day: SummaryDay, today: Date): Date => (day === "today" ? today : addDays(today, -1));
export const summaryHref = (day: SummaryDay = "today"): string => (day === "today" ? "/summary" : `/summary?day=${day}`);
export const readSummaryDay = (value: unknown): SummaryDay => SUMMARY_DAYS.find((known) => known === value) ?? "today";

/** The day a screen asked for. Null when it isn't one of the two any more, say after midnight. */
export function whichDay(iso: string, today: Date): SummaryDay | null {
  const date = parseISODate(iso);
  return date === null ? null : (SUMMARY_DAYS.find((day) => toISODate(dayOf(day, today)) === toISODate(date)) ?? null);
}

export type CountAndValue = { count: number; value: Dec };

export type DaySummary = {
  enquiries: number;
  quotes: CountAndValue;
  orders: CountAndValue & { /** Of them without checked rates: their value can still change. */ toCheck: number };
  received: Dec;
  /** What of it came how, the ways nobody paid by left out. */
  byMode: { mode: PaymentMode; amount: Dec }[];
  /** Cheques we got that day and the bank hasn't paid yet. */
  chequesWaiting: Dec;
  /** As of now, whichever day is shown. */
  pending: Dec;
  overdue: Dec;
};

/** Every quotation once, with the last version that went out that day. */
export function quotesSent(versions: readonly { quotationId: string; revision: number; grandTotal: MoneyValue }[]): CountAndValue {
  const last = new Map<string, { revision: number; grandTotal: MoneyValue }>();
  for (const version of versions) {
    if (version.revision > (last.get(version.quotationId)?.revision ?? 0)) last.set(version.quotationId, version);
  }
  return { count: last.size, value: [...last.values()].reduce((sum, { grandTotal }) => sum.plus(toDec(grandTotal)), new D(0)) };
}

const MODES = ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"] as const satisfies readonly PaymentMode[];

export function receivedOf(rows: readonly { mode: PaymentMode; amount: MoneyValue }[]): Pick<DaySummary, "received" | "byMode"> {
  const byMode = MODES.map((mode) => ({
    mode,
    amount: rows.filter((row) => row.mode === mode).reduce((sum, { amount }) => sum.plus(toDec(amount)), new D(0)),
  })).filter(({ amount }) => !amount.isZero());
  return { byMode, received: byMode.reduce((sum, { amount }) => sum.plus(amount), new D(0)) };
}

/** What stands for the words in { } brackets. */
export const summaryValues = (day: DaySummary, date: Date, companyName: string): ValuesOf<"DAILY_SUMMARY"> => ({
  company_name: companyName,
  date: formatDate(date),
  enquiries: String(day.enquiries),
  quotes: String(day.quotes.count),
  quotes_amount: formatMoney(day.quotes.value),
  orders: String(day.orders.count),
  orders_amount: formatMoney(day.orders.value),
  received: formatMoney(day.received),
  pending: formatMoney(day.pending),
  overdue: formatMoney(day.overdue),
});
