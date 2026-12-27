import { addDays, startOfDayIST, todayIST } from "../../src/lib/dates";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * A moment some days ago; `step` (0 to 8) puts things of the same day one after the other, a minute apart. Always
 * on that day in India, also when the demo data is loaded just after midnight, and never in the future.
 */
export function at(daysAgo: number, step = 0, now = new Date()): Date {
  if (daysAgo === 0) return now; // made a moment ago
  const midnight = startOfDayIST(addDays(todayIST(now), -daysAgo)).getTime();
  const last = Math.max(now.getTime() - daysAgo * DAY, midnight + 10 * MINUTE);
  return new Date(last - (9 - step) * MINUTE);
}
