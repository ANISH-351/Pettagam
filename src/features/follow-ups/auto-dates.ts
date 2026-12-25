import { addDays, weekdayOf } from "@/lib/dates";

/**
 * The days on which the app asks to follow up a sent quotation: `days` is the text in Settings
 * ("2,5" = 2 and 5 days after sending). A Sunday moves to Monday, and two on one day become one
 * (plans/06-quotations.md, default 21).
 */
export function autoFollowUpDates(days: string, sentOn: Date): Date[] {
  const dates = days
    .split(",")
    .map((text) => text.trim())
    .filter((text) => /^\d{1,3}$/.test(text))
    .map((text) => addDays(sentOn, Number(text)))
    .map((date) => (weekdayOf(date) === "sun" ? addDays(date, 1) : date));
  return [...new Set(dates.map((date) => date.getTime()))].sort((a, b) => a - b).map((time) => new Date(time));
}
