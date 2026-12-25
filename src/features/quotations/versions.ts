import { addDays, daysBetween } from "@/lib/dates";

// Versions and their dates (plans/06-quotations.md, Q2, defaults 11, 14 and 15). `today` is always
// handed in as todayIST().

export type QuoteDates = { quoteDate: Date; validUntil: Date | null };

/** A new quotation: from today, valid for the days in Settings. */
export function firstDates(today: Date, validityDays: number): { quoteDate: Date; validUntil: Date } {
  return { quoteDate: today, validUntil: addDays(today, validityDays) };
}

/** The same quotation dated today, valid for as many days as before. */
export function movedToToday(dates: QuoteDates, today: Date, validityDays: number): { quoteDate: Date; validUntil: Date } {
  const days = dates.validUntil ? Math.max(0, daysBetween(dates.quoteDate, dates.validUntil)) : validityDays;
  return firstDates(today, days);
}

/**
 * Sending a draft from an earlier day: "offer" to date it today, or "must" when its last day is
 * already over, because it would reach the buyer expired. Null when the dates are fine.
 */
export function redating({ quoteDate, validUntil }: QuoteDates, today: Date): "offer" | "must" | null {
  if (validUntil !== null && validUntil < today) return "must";
  return quoteDate < today ? "offer" : null;
}

/** The version the buyer sees: the newest one that was sent. */
export function newestSent<V extends { revision: number; sentAt: Date | null }>(versions: readonly V[]): V | null {
  return versions.reduce<V | null>(
    (best, version) => (version.sentAt && (!best || version.revision > best.revision) ? version : best),
    null,
  );
}
