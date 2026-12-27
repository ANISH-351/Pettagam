import { describe, expect, it } from "vitest";
import { toISODate } from "@/lib/dates";
import { lastMonths, shortAmount, sumByMonth, unitFor } from "./received";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("the last months", () => {
  it("go back over the new year, also from the 31st", () => {
    expect(lastMonths(day("2027-01-31"), 6).map(toISODate)).toEqual(["2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01", "2027-01-01"]);
    expect(lastMonths(day("2026-03-31"), 2).map(toISODate)).toEqual(["2026-02-01", "2026-03-01"]);
    expect(lastMonths(day("2026-12-26"), 1).map(toISODate)).toEqual(["2026-12-01"]);
  });

  it("each get their money, from the first day to the last", () => {
    const rows = [
      { day: day("2026-11-01"), amount: "0.10" },
      { day: day("2026-11-30"), amount: "0.20" },
      { day: day("2026-12-01"), amount: "5" },
      { day: day("2026-09-30"), amount: "999" }, // before the first month
    ];
    expect(sumByMonth(rows, lastMonths(day("2026-12-26"), 3)).map(({ month, amount }) => [toISODate(month), amount.toFixed(2)])).toEqual([
      ["2026-10-01", "0.00"],
      ["2026-11-01", "0.30"],
      ["2026-12-01", "5.00"],
    ]);
  });
});

describe("the short amounts above the bars", () => {
  it("are counted in what the largest one needs", () => {
    expect([0, 999, 1000, 99_999, 100_000, 9_999_999, 10_000_000].map(unitFor)).toEqual(["rupee", "rupee", "thousand", "thousand", "lakh", "lakh", "crore"]);
  });

  it("have one digit after the point, or none", () => {
    expect(shortAmount("719298", "lakh")).toBe("7.2");
    expect(shortAmount("700000", "lakh")).toBe("7");
    expect(shortAmount("0", "lakh")).toBe("0");
    expect(shortAmount("4999", "lakh")).toBe("<0.1");
    expect(shortAmount("5000", "lakh")).toBe("0.1");
  });
});
