import { describe, expect, it } from "vitest";
import { ageInDays, isOpen, isWaiting, movesFrom, statusAfter } from "./status";

describe("isOpen", () => {
  it("is New and Quoted: Won and Lost close the follow-ups", () => {
    expect((["NEW", "QUOTED", "WON", "LOST"] as const).map(isOpen)).toEqual([true, true, false, false]);
  });
});

describe("statusAfter", () => {
  it("follows New → Quoted → Won / Lost, and allows a deal without a quote", () => {
    expect(statusAfter("NEW", "QUOTED")).toBe("QUOTED");
    expect(statusAfter("QUOTED", "WON")).toBe("WON");
    expect(statusAfter("QUOTED", "LOST")).toBe("LOST");
    expect(statusAfter("NEW", "WON")).toBe("WON");
    expect(statusAfter("NEW", "LOST")).toBe("LOST");
  });

  it("opens a closed enquiry again as what it was before", () => {
    expect(statusAfter("LOST", "BACK", "QUOTED")).toBe("QUOTED");
    expect(statusAfter("WON", "BACK", "QUOTED")).toBe("QUOTED");
    expect(statusAfter("LOST", "BACK", "NEW")).toBe("NEW");
    expect(statusAfter("LOST", "BACK", null)).toBe("NEW");
    expect(statusAfter("LOST", "BACK", "something else")).toBe("NEW");
  });

  it("puts a wrongly marked Quoted back to New, whatever came before", () => {
    expect(statusAfter("QUOTED", "BACK", "NEW")).toBe("NEW");
    expect(statusAfter("QUOTED", "BACK", "QUOTED")).toBe("NEW");
  });

  it("refuses everything else", () => {
    expect(statusAfter("NEW", "BACK")).toBeNull();
    expect(statusAfter("QUOTED", "QUOTED")).toBeNull();
    expect(statusAfter("WON", "LOST")).toBeNull();
    expect(statusAfter("LOST", "WON")).toBeNull();
    expect(movesFrom("WON")).toEqual(["BACK"]);
  });
});

describe("age", () => {
  const at = (text: string) => new Date(text);

  it("counts calendar days in India, not 24 hours", () => {
    // 11:50 PM on the 21st, looked at 12:10 AM on the 22nd (India time)
    expect(ageInDays(at("2026-12-21T18:20:00Z"), at("2026-12-21T18:40:00Z"))).toBe(1);
    // 12:10 AM and 11:50 PM of the same India day, on two UTC dates
    expect(ageInDays(at("2026-12-21T18:40:00Z"), at("2026-12-22T18:20:00Z"))).toBe(0);
    expect(ageInDays(at("2026-12-18T06:00:00Z"), at("2026-12-22T05:00:00Z"))).toBe(4);
  });

  it("is never negative when clocks differ a little", () => {
    expect(ageInDays(at("2026-12-22T18:35:00Z"), at("2026-12-22T18:20:00Z"))).toBe(0);
  });

  it("calls only a New enquiry waiting, from the second day", () => {
    expect(isWaiting("NEW", 1)).toBe(false);
    expect(isWaiting("NEW", 2)).toBe(true);
    expect(isWaiting("QUOTED", 9)).toBe(false);
    expect(isWaiting("LOST", 9)).toBe(false);
  });
});
