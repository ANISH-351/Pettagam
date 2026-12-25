import type { EnquiryStatus, QuotationStatus } from "@/generated/prisma/enums";

// The rules of a quotation's life (plans/06-quotations.md, defaults 14, 18 and 26 to 31), used by the
// server actions and by the screens, so a button never offers what the server would refuse.

/** What people see. "Expired" isn't stored: a sent quotation is expired once "valid until" has passed. */
export const QUOTATION_STATES = ["DRAFT", "SENT", "EXPIRED", "WON", "LOST"] as const;
export type QuotationState = (typeof QUOTATION_STATES)[number];

export function quotationState(
  { status, validUntil }: { status: QuotationStatus; validUntil: Date | null },
  today: Date,
): QuotationState {
  return status === "SENT" && isPast(validUntil, today) ? "EXPIRED" : status;
}

/** "Valid until" counts as a whole day: the quotation still holds on that day. */
export function isPast(validUntil: Date | null, today: Date): boolean {
  return validUntil !== null && validUntil < today;
}

/**
 * EDIT changes the draft in place, REVISE makes the next version. SEND_AGAIN only opens WhatsApp once
 * more. ORDER makes the order, and wins the quotation if it wasn't yet. BACK undoes Won or Lost.
 */
export type QuotationMove = "EDIT" | "SEND" | "DELETE" | "DISCARD" | "REVISE" | "SEND_AGAIN" | "ORDER" | "WON" | "LOST" | "BACK";

type Stage = { status: QuotationStatus; currentRevision: number };

export function movesFrom({ status, currentRevision }: Stage): readonly QuotationMove[] {
  switch (status) {
    case "DRAFT":
      // A draft of version 2 can be thrown away, but not the quotation: the buyer has version 1.
      return ["EDIT", "SEND", currentRevision > 1 ? "DISCARD" : "DELETE"];
    case "SENT":
      return ["ORDER", "REVISE", "SEND_AGAIN", "WON", "LOST"];
    case "WON":
      return ["ORDER", "SEND_AGAIN", "BACK"];
    case "LOST":
      return ["SEND_AGAIN", "BACK"];
  }
}

export function canMove(quotation: Stage, move: QuotationMove): boolean {
  return movesFrom(quotation).includes(move);
}

/** The buyer has a version of it and hasn't decided: its enquiry is won or lost through the quotation. */
export function isWithBuyer({ status, currentRevision }: Stage): boolean {
  return status === "SENT" || (status === "DRAFT" && currentRevision > 1);
}

/**
 * The quotation an enquiry follows (default 28): the one the buyer is thinking about, or the one that
 * won it. Then the enquiry can't be won, lost or opened again by itself, so the two never disagree.
 */
export function decidingQuotation<Q extends Stage>(enquiry: EnquiryStatus, quotations: readonly Q[]): Q | null {
  if (enquiry === "LOST") return null;
  return quotations.find((one) => (enquiry === "WON" ? one.status === "WON" : isWithBuyer(one))) ?? null;
}
