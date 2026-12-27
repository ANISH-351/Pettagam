import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  startOfMonth,
  daysBetween,
  financialYear,
  financialYearLabel,
  formatDate,
  formatDateTime,
  formatDay,
  parseISODate,
  formatWithWeekday,
  toBusinessDate,
  toISODate,
} from "./dates";

const day = (iso: string) => parseISODate(iso)!;

describe("toBusinessDate (India calendar day)", () => {
  it("rolls over at India midnight, not UTC midnight", () => {
    expect(toISODate(toBusinessDate(new Date("2026-12-15T18:29:59Z")))).toBe("2026-12-15");
    expect(toISODate(toBusinessDate(new Date("2026-12-15T18:30:00Z")))).toBe("2026-12-16");
    expect(toISODate(toBusinessDate(new Date("2026-12-15T20:00:00Z")))).toBe("2026-12-16");
  });

  it("is the same day early in the UTC morning", () => {
    expect(toISODate(toBusinessDate(new Date("2026-12-15T00:10:00Z")))).toBe("2026-12-15");
  });
});

describe("parseISODate", () => {
  it("accepts real dates", () => {
    expect(toISODate(day("2028-02-29"))).toBe("2028-02-29");
  });

  it("rejects impossible dates and other formats", () => {
    expect(parseISODate("2027-02-29")).toBeNull();
    expect(parseISODate("2026-13-01")).toBeNull();
    expect(parseISODate("15-12-2026")).toBeNull();
    expect(parseISODate("")).toBeNull();
  });
});

describe("formatting", () => {
  it("shows business dates as DD-MM-YYYY", () => {
    expect(formatDate(day("2026-12-05"))).toBe("05-12-2026");
  });

  it("shows timestamps in India time with AM/PM", () => {
    expect(formatDateTime(new Date("2026-12-15T09:00:00Z"))).toBe("15-12-2026 02:30 PM");
    expect(formatDateTime(new Date("2026-12-14T18:30:00Z"))).toBe("15-12-2026 12:00 AM");
    expect(formatDateTime(new Date("2026-12-15T06:30:00Z"))).toBe("15-12-2026 12:00 PM");
  });
});

describe("financial year", () => {
  it("runs April to March", () => {
    expect(financialYear(day("2026-12-15"))).toBe("2627");
    expect(financialYear(day("2026-04-01"))).toBe("2627");
    expect(financialYear(day("2027-03-31"))).toBe("2627");
    expect(financialYear(day("2027-04-01"))).toBe("2728");
    expect(financialYear(day("2100-01-15"))).toBe("9900");
  });

  it("has a readable label", () => {
    expect(financialYearLabel("2627")).toBe("2026-27");
  });
});

describe("day maths", () => {
  it("adds days across month ends", () => {
    expect(toISODate(addDays(day("2026-12-30"), 5))).toBe("2027-01-04");
  });

  it("adds months, and stays in a shorter one", () => {
    expect(toISODate(addMonths(day("2026-12-26"), 3))).toBe("2027-03-26");
    expect(toISODate(addMonths(day("2026-11-30"), 3))).toBe("2027-02-28");
    expect(toISODate(addMonths(day("2027-11-30"), 3))).toBe("2028-02-29");
    expect(toISODate(addMonths(day("2026-05-31"), -3))).toBe("2026-02-28");
    expect(toISODate(addMonths(day("2026-01-15"), -1))).toBe("2025-12-15");
    expect(toISODate(startOfMonth(day("2026-12-31")))).toBe("2026-12-01");
  });

  it("counts days between dates", () => {
    expect(daysBetween(day("2026-12-01"), day("2026-12-31"))).toBe(30);
    expect(daysBetween(day("2026-12-31"), day("2026-12-01"))).toBe(-30);
  });
});

describe("formatDay (the India day of a timestamp)", () => {
  it("is right between midnight and 5:30 in the morning too", () => {
    expect(formatDay(new Date("2026-12-22T19:30:00Z"))).toBe("23-12-2026"); // 1:00 AM on the 23rd
    expect(formatDay(new Date("2026-12-23T18:29:00Z"))).toBe("23-12-2026"); // 11:59 PM
  });
});

describe("formatWithWeekday", () => {
  it("names the weekday of the calendar day, whatever the clock zone", () => {
    const t = (key: string) => key.replace("weekdays.", "");
    expect(formatWithWeekday(parseISODate("2026-12-26")!, t)).toBe("sat 26-12-2026");
    expect(formatWithWeekday(parseISODate("2026-12-27")!, t)).toBe("sun 27-12-2026");
  });
});
