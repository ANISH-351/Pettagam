import { describe, expect, it } from "vitest";
import { parseISODate, toISODate } from "@/lib/dates";
import { firstDates, movedToToday, newestSent, redating } from "./versions";

const day = (text: string) => parseISODate(text) as Date;
const today = day("2026-12-25");
const text = ({ quoteDate, validUntil }: { quoteDate: Date; validUntil: Date }) => [
  toISODate(quoteDate),
  toISODate(validUntil),
];

describe("dates of a quotation", () => {
  it("a new one is valid for the days in Settings", () => {
    expect(text(firstDates(today, 15))).toEqual(["2026-12-25", "2027-01-09"]);
    expect(text(firstDates(today, 0))).toEqual(["2026-12-25", "2026-12-25"]);
  });

  it("dated today, it stays valid for as many days as before", () => {
    const old = { quoteDate: day("2026-12-01"), validUntil: day("2026-12-08") };
    expect(text(movedToToday(old, today, 15))).toEqual(["2026-12-25", "2027-01-01"]);
    expect(text(movedToToday({ ...old, validUntil: null }, today, 15))).toEqual(["2026-12-25", "2027-01-09"]);
  });

  it("offers a new date for an old draft, and insists when its last day is over", () => {
    expect(redating({ quoteDate: today, validUntil: day("2027-01-09") }, today)).toBeNull();
    expect(redating({ quoteDate: day("2026-12-24"), validUntil: today }, today)).toBe("offer");
    expect(redating({ quoteDate: day("2026-12-01"), validUntil: day("2026-12-24") }, today)).toBe("must");
    expect(redating({ quoteDate: day("2026-12-30"), validUntil: day("2027-01-09") }, today)).toBeNull();
  });
});

describe("newestSent", () => {
  const sent = day("2026-12-20");
  it("is the version with the highest number that was sent, in any order", () => {
    const [v1, v2, v3] = [
      { revision: 1, sentAt: sent },
      { revision: 2, sentAt: sent },
      { revision: 3, sentAt: null },
    ];
    expect(newestSent([v3, v2, v1])).toBe(v2);
    expect(newestSent([v1, v3])).toBe(v1);
    expect(newestSent([v3])).toBeNull();
    expect(newestSent([])).toBeNull();
  });
});
