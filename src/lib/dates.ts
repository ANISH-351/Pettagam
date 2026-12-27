// Business dates are calendar days in India time (Asia/Kolkata, UTC+5:30, no daylight saving).
// A business date is a JS Date at UTC midnight of that calendar day, which is exactly how
// Prisma reads and writes `@db.Date` columns. So "today" never depends on the server's clock zone.

export const APP_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The calendar day in India for a moment in time, as a UTC-midnight Date. */
export function toBusinessDate(moment: Date = new Date()): Date {
  const ist = new Date(moment.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

/** Today in India, as a business date. */
export function todayIST(now: Date = new Date()): Date {
  return toBusinessDate(now);
}

/** "YYYY-MM-DD", the value format of `<input type="date">`. */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Parses "YYYY-MM-DD" into a business date. Returns null for anything else, including 31-02. */
export function parseISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
}

/** "DD-MM-YYYY" for a business date. */
export function formatDate(date: Date): string {
  return `${pad2(date.getUTCDate())}-${pad2(date.getUTCMonth() + 1)}-${date.getUTCFullYear()}`;
}

/** "DD-MM-YYYY" of a timestamp such as createdAt: the day it was in India, also just after midnight. */
export function formatDay(moment: Date): string {
  return formatDate(toBusinessDate(moment));
}

/** "DD-MM-YYYY 02:30 PM" in India time, for a timestamp such as createdAt. */
export function formatDateTime(moment: Date): string {
  const ist = new Date(moment.getTime() + IST_OFFSET_MS);
  const hours24 = ist.getUTCHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const suffix = hours24 < 12 ? "AM" : "PM";
  return `${formatDate(ist)} ${pad2(hours12)}:${pad2(ist.getUTCMinutes())} ${suffix}`;
}

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** The weekday of a business date; its short name is in messages "common.weekdays". */
export function weekdayOf(date: Date): Weekday {
  return WEEKDAYS[date.getUTCDay()];
}

/** "Sat 26-12-2026". `t` is the translator of "common", on the server or in the browser. */
export function formatWithWeekday(date: Date, t: (key: `weekdays.${Weekday}`) => string): string {
  return `${t(`weekdays.${weekdayOf(date)}`)} ${formatDate(date)}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** 26-12-2026 → 01-12-2026 */
export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

/** The same day some months later; the last day of that month when it has no such day (30-11 + 3 = 28-02). */
export function addMonths(date: Date, months: number): Date {
  const [year, month] = [date.getUTCFullYear(), date.getUTCMonth() + months];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

/** Whole days from `from` to `to` (both business dates). Negative if `to` is earlier. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/**
 * Financial year (April to March) of a business date, written the short way:
 * 15-12-2026 → "2627", 15-03-2027 → "2627", 01-04-2027 → "2728".
 */
export function financialYear(date: Date): string {
  const year = date.getUTCFullYear();
  const startYear = date.getUTCMonth() >= 3 ? year : year - 1;
  return `${pad2(startYear % 100)}${pad2((startYear + 1) % 100)}`;
}

/** "2627" → "2026-27" */
export function financialYearLabel(fy: string): string {
  return `20${fy.slice(0, 2)}-${fy.slice(2, 4)}`;
}

/** Start of a moment's India day as a timestamp (for filtering DateTime columns by India dates). */
export function startOfDayIST(date: Date): Date {
  // `date` is a business date (UTC midnight of the India day); India midnight is 5:30 earlier in UTC.
  return new Date(date.getTime() - IST_OFFSET_MS);
}
