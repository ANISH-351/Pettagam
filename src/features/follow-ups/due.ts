import type { FollowUpStatus } from "@/generated/prisma/enums";
import { addDays, daysBetween, toISODate } from "@/lib/dates";

// When a follow-up is due, in India time (plans/05-follow-ups.md, defaults 2, 3 and 6). `today` is
// always handed in as todayIST(), so the server, the screens and the tests agree on the day.

export type DueState = "today" | "overdue" | "upcoming" | "done" | "cancelled";

export function dueState(followUp: { status: FollowUpStatus; dueDate: Date }, today: Date): DueState {
  if (followUp.status === "DONE") return "done";
  if (followUp.status === "CANCELLED") return "cancelled";
  const days = daysBetween(today, followUp.dueDate);
  return days === 0 ? "today" : days < 0 ? "overdue" : "upcoming";
}

/** Whole days past the due date; 0 when it isn't late. */
export function daysLate(dueDate: Date, today: Date): number {
  return Math.max(0, daysBetween(dueDate, today));
}

/** "Tomorrow · In 3 days · In a week" */
export const QUICK_DAYS = [1, 3, 7] as const;
export type QuickDay = (typeof QUICK_DAYS)[number];

export function quickDays(today: Date): { days: QuickDay; value: string }[] {
  return QUICK_DAYS.map((days) => ({ days, value: toISODate(addDays(today, days)) }));
}

/** A follow-up can be planned for today up to a year ahead. */
export const MAX_DAYS_AHEAD = 365;

export function dueDateProblem(date: Date, today: Date): "past" | "tooFar" | null {
  const days = daysBetween(today, date);
  return days < 0 ? "past" : days > MAX_DAYS_AHEAD ? "tooFar" : null;
}
