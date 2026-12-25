import { z } from "zod";
import { day, NOTES_MAX, pastDayProblem } from "@/features/documents/schemas";
import { addDays, financialYear, financialYearLabel, formatDate } from "@/lib/dates";
import type { Dec } from "@/lib/money";
import { err, optionalAmount, optionalText, requiredText } from "@/lib/validation";

export { NOTES_MAX };
export const PO_MAX = 40;
export const TERMS_MAX = 3000;
export const SHIP_TO_MAX = 500;
export const CANCEL_REASON_MAX = 500;
/** The due date is at most a year after the date of the invoice. */
export const MAX_CREDIT_DAYS = 365;

export const INVOICE_FIELDS = ["invoiceDate", "dueDate", "buyerPoNumber", "shipToAddress", "notes", "terms"] as const;

export const invoiceSchema = z
  .object({
    invoiceDate: day,
    dueDate: day,
    buyerPoNumber: optionalText(PO_MAX),
    shipToAddress: optionalText(SHIP_TO_MAX),
    notes: optionalText(NOTES_MAX),
    terms: optionalText(TERMS_MAX),
  })
  .superRefine(({ invoiceDate, dueDate }, ctx) => {
    const message =
      dueDate < invoiceDate
        ? err("dueBeforeInvoice")
        : dueDate > addDays(invoiceDate, MAX_CREDIT_DAYS)
          ? err("dueTooFar", { days: MAX_CREDIT_DAYS })
          : null;
    if (message) ctx.addIssue({ code: "custom", path: ["dueDate"], message });
  });

/** The invoices whose numbers come just before and just after this one. */
export type Neighbours = {
  before: { number: string; invoiceDate: Date } | null;
  after: { number: string; invoiceDate: Date } | null;
};

/**
 * Numbers and dates run in the same order (Q2): not before the last invoice, not after the next one, and
 * not after today. A saved invoice also stays in the financial year its number says.
 */
export function invoiceDateProblem(date: Date, today: Date, { before, after }: Neighbours, saved?: Date): string | null {
  if (saved && financialYear(saved) !== financialYear(date)) {
    return err("otherFinancialYear", { year: financialYearLabel(financialYear(saved)) });
  }
  if (before && date < before.invoiceDate) {
    return err("beforeLastInvoice", { number: before.number, date: formatDate(before.invoiceDate) });
  }
  if (after && date > after.invoiceDate) {
    return err("afterNextInvoice", { number: after.number, date: formatDate(after.invoiceDate) });
  }
  return date.getTime() === saved?.getTime() ? null : pastDayProblem(date, today);
}

export const cancelInvoiceSchema = z.object({ reason: requiredText(CANCEL_REASON_MAX) });

// ── Old dues ──

export const OLD_DUE_FIELDS = ["invoiceDate", "amount", "number"] as const;
export const OLD_NUMBER_MAX = 20;
/** Old dues can be up to ten years old; anything older is a typing mistake. */
const OLDEST_YEARS = 10;

export function oldDueDateProblem(date: Date, today: Date): string | null {
  if (date > today) return err("dayInFuture");
  return date.getUTCFullYear() < today.getUTCFullYear() - OLDEST_YEARS ? err("yearTooOld", { years: OLDEST_YEARS }) : null;
}

export const oldDueSchema = (today: Date) =>
  z
    .object({
      invoiceDate: day,
      amount: optionalAmount.transform((value, ctx): Dec => {
        if (value && !value.isZero()) return value;
        ctx.addIssue({ code: "custom", message: err(value ? "moreThanZero" : "required") });
        return z.NEVER;
      }),
      number: optionalText(OLD_NUMBER_MAX),
    })
    .superRefine(({ invoiceDate }, ctx) => {
      const message = oldDueDateProblem(invoiceDate, today);
      if (message) ctx.addIssue({ code: "custom", path: ["invoiceDate"], message });
    });

/** "OLD-0001" for a bill whose number nobody knows; `used` are the numbers this company has already. */
export function nextOldNumber(used: readonly string[]): string {
  const highest = used.reduce((max, number) => Math.max(max, Number(/^OLD-(\d{4,})$/.exec(number)?.[1] ?? 0)), 0);
  return `OLD-${String(highest + 1).padStart(4, "0")}`;
}
