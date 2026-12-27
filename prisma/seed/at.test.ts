import { describe, expect, it } from "vitest";
import { addDays, toBusinessDate, toISODate, todayIST } from "../../src/lib/dates";
import { at } from "./at";

describe("at", () => {
  const moments = ["2026-12-31T18:35:00Z", "2027-02-28T18:30:01Z", "2027-04-01T06:00:00Z", "2027-04-10T18:29:00Z"];
  it("stays on the day it is asked for, at any time of the day", () => {
    for (const moment of moments) {
      const now = new Date(moment);
      for (const daysAgo of [0, 1, 2, 30]) {
        for (let step = 0; step <= 8; step++) {
          expect(toISODate(toBusinessDate(at(daysAgo, step, now)))).toBe(toISODate(addDays(todayIST(now), -daysAgo)));
        }
      }
    }
  });
  it("keeps the order of a day, and is never in the future", () => {
    for (const moment of moments) {
      const now = new Date(moment);
      const steps = Array.from({ length: 9 }, (_, step) => at(1, step, now).getTime());
      expect(steps).toEqual([...steps].sort((a, b) => a - b));
      expect(new Set(steps).size).toBe(9);
      expect(at(0, 8, now).getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });
});
