import type { EnquirySource, EnquiryStatus, LostReason } from "@/generated/prisma/enums";
import { daysBetween, toBusinessDate } from "@/lib/dates";

// The rules of an enquiry's life (plans/04-enquiries.md, defaults 4, 5 and 7), used by the server
// actions and by the screens, so a button never offers what the server would refuse.

export const ENQUIRY_SOURCES = [
  "WHATSAPP",
  "PHONE",
  "WALK_IN",
  "INDIAMART",
  "REFERENCE",
  "OTHER",
] as const satisfies readonly EnquirySource[];

export const LOST_REASONS = [
  "PRICE_HIGH",
  "BOUGHT_ELSEWHERE",
  "NO_REPLY",
  "DELIVERY_TIME",
  "QUALITY",
  "OTHER",
] as const satisfies readonly LostReason[];

/** Still waiting for an answer: these count for "someone already noted this number". */
export const OPEN_STATUSES = ["NEW", "QUOTED"] as const satisfies readonly EnquiryStatus[];

export function isOpen(status: EnquiryStatus): boolean {
  return (OPEN_STATUSES as readonly EnquiryStatus[]).includes(status);
}

/** What someone can do with an enquiry. BACK undoes the last step: Won or Lost → open again, Quoted → New. */
export type StatusMove = "QUOTED" | "WON" | "LOST" | "BACK";

const MOVES: Record<EnquiryStatus, readonly StatusMove[]> = {
  NEW: ["QUOTED", "WON", "LOST"],
  QUOTED: ["WON", "LOST", "BACK"],
  WON: ["BACK"],
  LOST: ["BACK"],
};

export function movesFrom(status: EnquiryStatus): readonly StatusMove[] {
  return MOVES[status];
}

/**
 * The status after a move, or null when it isn't allowed. `before` is the status it had before
 * the current one: a Won or Lost enquiry goes back to Quoted only if a price had been given.
 */
export function statusAfter(status: EnquiryStatus, move: StatusMove, before?: unknown): EnquiryStatus | null {
  if (!MOVES[status].includes(move)) return null;
  if (move !== "BACK") return move;
  return status !== "QUOTED" && before === "QUOTED" ? "QUOTED" : "NEW";
}

/** A new enquiry that has waited this many days for a price is shown in red. */
export const WAITING_DAYS = 2;

/** Calendar days in India since the enquiry came: 0 = today, 1 = yesterday, also just after midnight. */
export function ageInDays(createdAt: Date, now: Date = new Date()): number {
  return Math.max(0, daysBetween(toBusinessDate(createdAt), toBusinessDate(now)));
}

export function isWaiting(status: EnquiryStatus, days: number): boolean {
  return status === "NEW" && days >= WAITING_DAYS;
}
