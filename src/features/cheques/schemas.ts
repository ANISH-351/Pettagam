import { z } from "zod";
import { day } from "@/features/documents/schemas";
import { addDays, formatDate } from "@/lib/dates";
import { err, requiredText } from "@/lib/validation";
import { MAX_DAYS_AHEAD, validUntil } from "./steps";

/** What a payment by cheque has more than others (plans/10-cheques.md, defaults 1 to 4). */
export const CHEQUE_FIELDS = ["chequeNumber", "bankName", "chequeDate"] as const;
export type ChequeValues = Record<(typeof CHEQUE_FIELDS)[number], string>;
export const NO_CHEQUE: ChequeValues = { chequeNumber: "", bankName: "", chequeDate: "" };

export const BANK_MAX = 100; // the columns' sizes
export const BOUNCE_REASON_MAX = 200;

/** `gotOn`: the day we got it, when that day is one. */
export const chequeSchema = (today: Date, gotOn: Date | null) =>
  z.object({
    chequeNumber: z.string().transform((value, ctx): string => {
      const number = value.replace(/\s/g, "");
      if (/^\d{6}$/.test(number)) return number;
      ctx.addIssue({ code: "custom", message: err(number === "" ? "required" : "chequeNumber") });
      return z.NEVER;
    }),
    bankName: requiredText(BANK_MAX),
    chequeDate: day.superRefine((date, ctx) => {
      const until = validUntil(date);
      if (date > addDays(today, MAX_DAYS_AHEAD)) ctx.addIssue({ code: "custom", message: err("dayTooFar", { days: MAX_DAYS_AHEAD }) });
      else if (until < (gotOn ?? today)) ctx.addIssue({ code: "custom", message: err("chequeTooOld", { date: formatDate(until) }) });
    }),
  });

export type ChequeData = z.output<ReturnType<typeof chequeSchema>>;

/** One step on its way: the day, and why it bounced. */
export const stepSchema = z.object({ date: day });
export const bounceSchema = stepSchema.extend({ reason: requiredText(BOUNCE_REASON_MAX) });
