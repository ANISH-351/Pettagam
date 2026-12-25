import { describe, expect, it } from "vitest";
import { addDays, parseISODate, todayIST } from "@/lib/dates";
import { daysLate, dueDateProblem, dueState, quickDays } from "./due";

const day = (iso: string) => parseISODate(iso)!;
const open = (iso: string) => ({ status: "OPEN" as const, dueDate: day(iso) });

describe("when a follow-up is due", () => {
  it("is today, overdue or upcoming by the calendar day", () => {
    const today = day("2026-12-24");
    expect(dueState(open("2026-12-24"), today)).toBe("today");
    expect(dueState(open("2026-12-23"), today)).toBe("overdue");
    expect(dueState(open("2026-12-25"), today)).toBe("upcoming");
    expect(daysLate(day("2026-12-21"), today)).toBe(3);
    expect(daysLate(day("2026-12-25"), today)).toBe(0);
  });

  it("changes at midnight in India, not at midnight in UTC", () => {
    const followUp = open("2026-12-24");
    // 11:59 PM and 12:01 AM in India
    expect(dueState(followUp, todayIST(new Date("2026-12-24T18:29:00Z")))).toBe("today");
    expect(dueState(followUp, todayIST(new Date("2026-12-24T18:31:00Z")))).toBe("overdue");
    // 5:00 AM in India on the 24th is still the 23rd in UTC
    expect(dueState(followUp, todayIST(new Date("2026-12-23T23:30:00Z")))).toBe("today");
  });

  it("is never late once it is closed", () => {
    const dueDate = day("2026-01-01");
    expect(dueState({ status: "DONE", dueDate }, day("2026-12-24"))).toBe("done");
    expect(dueState({ status: "CANCELLED", dueDate }, day("2026-12-24"))).toBe("cancelled");
  });
});

describe("the days to choose from", () => {
  it("offers tomorrow, 3 days and a week, across the new year", () => {
    expect(quickDays(day("2026-12-30")).map(({ value }) => value)).toEqual(["2026-12-31", "2027-01-02", "2027-01-06"]);
  });

  it("allows today up to a year ahead", () => {
    const today = day("2026-12-24");
    expect(dueDateProblem(today, today)).toBeNull();
    expect(dueDateProblem(addDays(today, 365), today)).toBeNull();
    expect(dueDateProblem(addDays(today, 366), today)).toBe("tooFar");
    expect(dueDateProblem(addDays(today, -1), today)).toBe("past");
  });
});
