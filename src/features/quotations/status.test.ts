import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { canMove, isWithBuyer, movesFrom, quotationState, decidingQuotation } from "./status";

const day = (text: string) => parseISODate(text) as Date;
const today = day("2026-12-25");

describe("quotationState", () => {
  it("is expired from the day after 'valid until'", () => {
    expect(quotationState({ status: "SENT", validUntil: day("2026-12-26") }, today)).toBe("SENT");
    expect(quotationState({ status: "SENT", validUntil: today }, today)).toBe("SENT");
    expect(quotationState({ status: "SENT", validUntil: day("2026-12-24") }, today)).toBe("EXPIRED");
  });

  it("never calls a draft, a won or a lost one expired", () => {
    for (const status of ["DRAFT", "WON", "LOST"] as const) {
      expect(quotationState({ status, validUntil: day("2026-01-01") }, today)).toBe(status);
    }
  });

  it("without a last day it stays sent", () => {
    expect(quotationState({ status: "SENT", validUntil: null }, today)).toBe("SENT");
  });
});

describe("movesFrom", () => {
  it("a first draft can be deleted, a draft of version 2 only discarded", () => {
    expect(movesFrom({ status: "DRAFT", currentRevision: 1 })).toEqual(["EDIT", "SEND", "DELETE"]);
    expect(movesFrom({ status: "DRAFT", currentRevision: 2 })).toEqual(["EDIT", "SEND", "DISCARD"]);
  });

  it("won and lost only follow on sent", () => {
    for (const move of ["WON", "LOST"] as const) {
      expect(canMove({ status: "SENT", currentRevision: 1 }, move)).toBe(true);
      expect(canMove({ status: "DRAFT", currentRevision: 1 }, move)).toBe(false);
      expect(canMove({ status: "DRAFT", currentRevision: 2 }, move)).toBe(false);
      expect(canMove({ status: "WON", currentRevision: 1 }, move)).toBe(false);
      expect(canMove({ status: "LOST", currentRevision: 1 }, move)).toBe(false);
    }
  });

  it("an order comes from the version the buyer has, also once it is won", () => {
    expect(canMove({ status: "SENT", currentRevision: 2 }, "ORDER")).toBe(true);
    expect(canMove({ status: "WON", currentRevision: 1 }, "ORDER")).toBe(true);
    expect(canMove({ status: "DRAFT", currentRevision: 1 }, "ORDER")).toBe(false);
    expect(canMove({ status: "DRAFT", currentRevision: 2 }, "ORDER")).toBe(false);
    expect(canMove({ status: "LOST", currentRevision: 1 }, "ORDER")).toBe(false);
  });

  it("a sent one is never edited in place, a closed one must be opened first", () => {
    expect(canMove({ status: "SENT", currentRevision: 1 }, "EDIT")).toBe(false);
    expect(canMove({ status: "SENT", currentRevision: 1 }, "REVISE")).toBe(true);
    expect(canMove({ status: "WON", currentRevision: 1 }, "REVISE")).toBe(false);
    expect(canMove({ status: "LOST", currentRevision: 3 }, "BACK")).toBe(true);
  });
});

describe("isWithBuyer", () => {
  it("counts from the first time it was sent until it is won or lost", () => {
    expect(isWithBuyer({ status: "DRAFT", currentRevision: 1 })).toBe(false);
    expect(isWithBuyer({ status: "SENT", currentRevision: 1 })).toBe(true);
    expect(isWithBuyer({ status: "DRAFT", currentRevision: 2 })).toBe(true);
    expect(isWithBuyer({ status: "WON", currentRevision: 2 })).toBe(false);
    expect(isWithBuyer({ status: "LOST", currentRevision: 1 })).toBe(false);
  });
});

describe("decidingQuotation", () => {
  const draft = { status: "DRAFT", currentRevision: 1 } as const;
  const v2 = { status: "DRAFT", currentRevision: 2 } as const;
  const sent = { status: "SENT", currentRevision: 1 } as const;
  const won = { status: "WON", currentRevision: 1 } as const;
  const lost = { status: "LOST", currentRevision: 1 } as const;

  it("is the one with the buyer while the enquiry is open", () => {
    expect(decidingQuotation("NEW", [draft])).toBeNull();
    expect(decidingQuotation("QUOTED", [draft, lost, sent])).toBe(sent);
    expect(decidingQuotation("QUOTED", [v2])).toBe(v2);
  });

  it("is the one that won it, and none once the enquiry is lost", () => {
    expect(decidingQuotation("WON", [sent, won])).toBe(won);
    expect(decidingQuotation("WON", [sent])).toBeNull();
    expect(decidingQuotation("LOST", [lost, sent])).toBeNull();
  });
});
