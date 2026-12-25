import { describe, expect, it } from "vitest";
import { parseISODate, toISODate } from "@/lib/dates";
import { autoFollowUpDates } from "./auto-dates";

const dates = (days: string, sentOn: string) => autoFollowUpDates(days, parseISODate(sentOn) as Date).map(toISODate);

describe("autoFollowUpDates", () => {
  it("counts from the day it was sent", () => {
    expect(dates("2,5", "2026-12-21")).toEqual(["2026-12-23", "2026-12-26"]); // Monday → Wednesday, Saturday
  });

  it("moves a Sunday to Monday", () => {
    expect(dates("2,5", "2026-12-25")).toEqual(["2026-12-28", "2026-12-30"]); // Friday → Sunday 27, Wednesday 30
  });

  it("makes one of two that fall on the same day", () => {
    expect(dates("2,3", "2026-12-25")).toEqual(["2026-12-28"]); // Sunday 27 → 28, and Monday 28
  });

  it("takes any order and spaces, and none at all", () => {
    expect(dates(" 5 , 2", "2026-12-21")).toEqual(["2026-12-23", "2026-12-26"]);
    expect(dates("", "2026-12-21")).toEqual([]);
  });
});
