import { z } from "zod";
import { day, MAX_DAYS_BACK, NOTES_MAX } from "@/features/documents/schemas";
import { LOST_FIELDS, lostSchema } from "@/features/enquiries/schemas";
import { addDays, daysBetween } from "@/lib/dates";
import { err, optionalText } from "@/lib/validation";

export const TERMS_MAX = 3000;
/** "Valid until" can be at most a year after the date. */
export const MAX_VALID_DAYS = 365;
/** The date of a quotation: up to a year back, and a month ahead. */
const MAX_DAYS_AHEAD = 30;

/** Everything the form sends besides the customer and the lines. */
export const QUOTE_FIELDS = ["quoteDate", "validUntil", "notes", "terms"] as const;

/** `saved` is the date a draft already has: it stays allowed, however old it is. */
export const quoteSchema = (today: Date, saved?: Date) =>
  z
    .object({
      quoteDate: day,
      validUntil: day,
      notes: optionalText(NOTES_MAX),
      terms: optionalText(TERMS_MAX),
    })
    .superRefine(({ quoteDate, validUntil }, ctx) => {
      if (quoteDate.getTime() !== saved?.getTime()) {
        if (quoteDate > addDays(today, MAX_DAYS_AHEAD)) {
          ctx.addIssue({ code: "custom", path: ["quoteDate"], message: err("dayTooFar", { days: MAX_DAYS_AHEAD }) });
        } else if (quoteDate < addDays(today, -MAX_DAYS_BACK)) {
          ctx.addIssue({ code: "custom", path: ["quoteDate"], message: err("dayTooOld", { days: MAX_DAYS_BACK }) });
        }
      }
      const days = daysBetween(quoteDate, validUntil);
      if (days < 0) ctx.addIssue({ code: "custom", path: ["validUntil"], message: err("validBeforeDate") });
      else if (days > MAX_VALID_DAYS) {
        ctx.addIssue({ code: "custom", path: ["validUntil"], message: err("validTooLong", { days: MAX_VALID_DAYS }) });
      }
    });

export { LOST_FIELDS, lostSchema, NOTES_MAX };
