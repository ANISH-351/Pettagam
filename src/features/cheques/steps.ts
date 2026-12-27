import type { ChequeStatus } from "@/generated/prisma/enums";
import { addDays, addMonths, daysBetween, formatDate } from "@/lib/dates";
import { err } from "@/lib/validation";

// The way of a cheque: in hand, deposited, cleared or bounced (plans/10-cheques.md, defaults 8 to 12).

export const CHEQUE_STEPS = ["deposit", "clear", "bounce"] as const;
export type ChequeStep = (typeof CHEQUE_STEPS)[number];

/** What a step makes of a cheque. */
export const AFTER = { deposit: "DEPOSITED", clear: "CLEARED", bounce: "BOUNCED" } as const satisfies Record<ChequeStep, ChequeStatus>;

const NEXT: Record<ChequeStatus, readonly ChequeStep[]> = {
  RECEIVED: ["deposit"],
  DEPOSITED: ["clear", "bounce"],
  CLEARED: [],
  BOUNCED: ["deposit"], // once more (Q1)
};
export const nextSteps = (status: ChequeStatus): readonly ChequeStep[] => NEXT[status];

/** A bank pays a cheque until three months after the date on it. */
const VALID_MONTHS = 3;
export const validUntil = (chequeDate: Date): Date => addMonths(chequeDate, VALID_MONTHS);

/** The date on a cheque can be this far ahead (default 3). */
export const MAX_DAYS_AHEAD = 365;
/** "Due this week": the next so many days (PHASE1_PLAN.md §3, default 12). */
export const WEEK = 7;
/** This long before its last day the app warns (default 12). */
const WARN_DAYS = 14;

/** Where a cheque we hold stands: its date is still to come, it can go to the bank, or has to soon, or can't any more. */
export type InHand = "early" | "ready" | "soonTooOld" | "tooOld";
export function inHand(chequeDate: Date, today: Date): InHand {
  if (chequeDate > today) return "early";
  const left = daysBetween(today, validUntil(chequeDate));
  if (left < 0) return "tooOld";
  return left <= WARN_DAYS ? "soonTooOld" : "ready";
}

/** The oldest date on a cheque that a bank still takes today. */
export function oldestValid(today: Date): Date {
  let date = addMonths(today, -VALID_MONTHS);
  while (validUntil(date) < today) date = addDays(date, 1); // the end of a short month
  return date;
}

/** The last day to send the written demand of section 138: 30 days after the bank told us (Q3). */
export const noticeUntil = (bouncedOn: Date): Date => addDays(bouncedOn, 30);

type Dated = { status: ChequeStatus; chequeDate: Date; depositedOn: Date | null; bouncedOn: Date | null; receivedOn: Date };

const latest = (...days: (Date | null)[]) => new Date(Math.max(...days.map((day) => day?.getTime() ?? 0)));

/** Between which days a step can have happened. `to` is before `from` when it isn't possible yet. */
export function stepDays(step: ChequeStep, cheque: Dated, today: Date): { from: Date; to: Date } {
  if (step !== "deposit") return { from: cheque.depositedOn ?? cheque.receivedOn, to: today };
  const until = validUntil(cheque.chequeDate);
  return {
    from: latest(cheque.chequeDate, cheque.receivedOn, cheque.status === "BOUNCED" ? cheque.bouncedOn : null),
    to: until < today ? until : today,
  };
}

/** What is wrong with the day of a step, or null. */
export function stepDayProblem(step: ChequeStep, day: Date, cheque: Dated, today: Date): string | null {
  if (day > today) return err("dayInFuture");
  const { from, to } = stepDays(step, cheque, today);
  if (day < from) return err("dayNotBefore", { date: formatDate(from) });
  return day > to ? err("chequeTooOld", { date: formatDate(to) }) : null;
}
