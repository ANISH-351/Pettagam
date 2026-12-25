import { expect, it } from "vitest";
import { toISODate } from "@/lib/dates";
import { readDay } from "./day";

it.each([
  ["31-12-2026", "2026-12-31"], ["31/12/26", "2026-12-31"], ["1.4.2025", "2025-04-01"], ["2026-01-05", "2026-01-05"],
  ["15-Jan-26", "2026-01-15"], ["1 April 2025", "2025-04-01"], ["05-01-2026 10:30:00", "2026-01-05"], ["03/04/26", "2026-04-03"],
  ["12/31/26", null], ["31-02-2026", null], ["46022", null], ["Jan 2026", null], ["soon", null], ["15-Foo-26", null], ["", null],
])("%s → %s", (text, day) => {
  const read = readDay(text);
  expect(read && toISODate(read)).toBe(day);
});
