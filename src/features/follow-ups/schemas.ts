import { z } from "zod";
import { parseISODate, toISODate } from "@/lib/dates";
import { err, optionalText, requiredText } from "@/lib/validation";
import { dueDateProblem, MAX_DAYS_AHEAD } from "./due";

export const NOTE_MAX = 500; // the column's size
export const OUTCOME_MAX = 1000;

/** Everything the add and change form sends. `subject` is "customer:<id>" or "enquiry:<id>" (subject.ts). */
export const FOLLOW_UP_FIELDS = ["subject", "note", "dueDate", "assignedToId"] as const;
export type FollowUpField = (typeof FOLLOW_UP_FIELDS)[number];

/** "YYYY-MM-DD" from today to a year ahead. `keep`: the day it has now may stay, however late it is. */
const dueDate = (today: Date, keep?: Date) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      const problem = (message: string) => {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      };
      if (value === "") return problem(err("pickDay"));
      const date = parseISODate(value);
      if (!date) return problem(err("pickDay"));
      if (keep && value === toISODate(keep)) return date;
      const wrong = dueDateProblem(date, today);
      if (wrong === "past") return problem(err("dayInPast"));
      if (wrong === "tooFar") return problem(err("dayTooFar", { days: MAX_DAYS_AHEAD }));
      return date;
    });

export const followUpSchema = (today: Date, keep?: Date) =>
  z.object({ note: requiredText(NOTE_MAX), dueDate: dueDate(today, keep) });

/** Mark done: what happened, and the next follow-up when a day was chosen for it. */
export const DONE_FIELDS = ["outcome", "nextDate", "nextNote", "nextAssignedToId"] as const;
export type DoneField = (typeof DONE_FIELDS)[number];

export const doneSchema = (today: Date, planNext: boolean) =>
  z.object({
    outcome: requiredText(OUTCOME_MAX),
    nextDate: planNext ? dueDate(today) : z.string().transform(() => null),
    nextNote: planNext ? requiredText(NOTE_MAX) : optionalText(NOTE_MAX),
  });

export const NOT_NEEDED_FIELDS = ["reason"] as const;
export const notNeededSchema = z.object({ reason: requiredText(OUTCOME_MAX) });
