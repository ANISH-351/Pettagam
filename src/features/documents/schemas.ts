import { z } from "zod";
import { addDays, parseISODate } from "@/lib/dates";
import { err } from "@/lib/validation";

// Form rules that quotations, orders and later invoices share.

/** A customer who is added together with the document, and the answer to "is this the same customer?". */
export const NEW_CUSTOMER_FIELDS = ["name", "phone", "gstin", "stateCode"] as const;
export type NewCustomerField = (typeof NEW_CUSTOMER_FIELDS)[number];

export const NOTES_MAX = 2000;

/** A document can be dated up to a year back. */
export const MAX_DAYS_BACK = 365;

/** A day that has to be picked. */
export const day = z.string().transform((value, ctx): Date => {
  const date = parseISODate(value);
  if (date) return date;
  ctx.addIssue({ code: "custom", message: err("pickDay") });
  return z.NEVER;
});

/** What is wrong with the date of an order or a receipt: it lies in the future, or too far back. */
export function pastDayProblem(date: Date, today: Date): string | null {
  if (date > today) return err("dayInFuture");
  if (date < addDays(today, -MAX_DAYS_BACK)) return err("dayTooOld", { days: MAX_DAYS_BACK });
  return null;
}
