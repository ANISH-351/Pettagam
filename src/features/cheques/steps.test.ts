import { describe, expect, it } from "vitest";
import { addDays, parseISODate, toISODate } from "@/lib/dates";
import { inHand, nextSteps, noticeUntil, oldestValid, stepDayProblem, stepDays, validUntil } from "./steps";

const day = (text: string) => parseISODate(text) as Date;
const cheque = (over: Partial<Parameters<typeof stepDays>[1]> = {}) => ({
  status: "RECEIVED" as const,
  chequeDate: day("2026-12-20"),
  receivedOn: day("2026-12-10"),
  depositedOn: null,
  bouncedOn: null,
  ...over,
});

describe("the way of a cheque", () => {
  it("goes from in hand to the bank, and from there to cleared or bounced", () => {
    expect(nextSteps("RECEIVED")).toEqual(["deposit"]);
    expect(nextSteps("DEPOSITED")).toEqual(["clear", "bounce"]);
    expect(nextSteps("CLEARED")).toEqual([]);
    expect(nextSteps("BOUNCED")).toEqual(["deposit"]);
  });

  it("is valid for three months, also when that month is shorter", () => {
    expect(toISODate(validUntil(day("2026-12-26")))).toBe("2027-03-26");
    expect(toISODate(validUntil(day("2026-11-30")))).toBe("2027-02-28");
    expect(toISODate(validUntil(day("2027-11-30")))).toBe("2028-02-29");
    expect(toISODate(validUntil(day("2026-10-31")))).toBe("2027-01-31");
  });

  it("warns in the last two weeks, and says when it is too old", () => {
    const from = day("2026-09-30"); // valid until 30-12-2026
    expect(inHand(from, day("2026-09-29"))).toBe("early");
    expect(inHand(from, day("2026-09-30"))).toBe("ready");
    expect(inHand(from, day("2026-12-15"))).toBe("ready");
    expect(inHand(from, day("2026-12-16"))).toBe("soonTooOld");
    expect(inHand(from, day("2026-12-30"))).toBe("soonTooOld");
    expect(inHand(from, day("2026-12-31"))).toBe("tooOld");
  });

  it("finds the oldest cheque that still goes, for every day of four years", () => {
    for (let today = day("2025-01-01"); today < day("2029-01-01"); today = addDays(today, 1)) {
      const oldest = oldestValid(today);
      expect(validUntil(oldest) >= today, toISODate(today)).toBe(true);
      expect(validUntil(addDays(oldest, -1)) < today, toISODate(today)).toBe(true);
    }
  });

  it("counts 30 days for a legal notice", () => {
    expect(toISODate(noticeUntil(day("2026-12-26")))).toBe("2027-01-25");
  });
});

describe("the day of a step", () => {
  const today = day("2026-12-26");

  it("is not before the date on the cheque, nor before we got it", () => {
    expect(stepDayProblem("deposit", day("2026-12-19"), cheque(), today)).toBe('dayNotBefore|{"date":"20-12-2026"}');
    expect(stepDayProblem("deposit", day("2026-12-20"), cheque(), today)).toBeNull();
    const late = cheque({ receivedOn: day("2026-12-24") });
    expect(stepDayProblem("deposit", day("2026-12-23"), late, today)).toBe('dayNotBefore|{"date":"24-12-2026"}');
  });

  it("is not in the future", () => {
    expect(stepDayProblem("deposit", day("2026-12-27"), cheque(), today)).toBe("dayInFuture");
    const ahead = cheque({ chequeDate: day("2027-01-05") });
    expect(stepDayProblem("deposit", today, ahead, today)).toBe('dayNotBefore|{"date":"05-01-2027"}');
    const { from, to } = stepDays("deposit", ahead, today);
    expect(to < from).toBe(true);
  });

  it("is not after the cheque became too old, but can be noted later", () => {
    const old = cheque({ chequeDate: day("2026-09-10"), receivedOn: day("2026-09-10") }); // until 10-12-2026
    expect(stepDayProblem("deposit", day("2026-12-10"), old, today)).toBeNull();
    expect(stepDayProblem("deposit", day("2026-12-11"), old, today)).toBe('chequeTooOld|{"date":"10-12-2026"}');
  });

  it("clears or bounces on the day it was deposited or later, however old it is by then", () => {
    const there = cheque({ status: "DEPOSITED", chequeDate: day("2026-09-10"), depositedOn: day("2026-12-09") });
    expect(stepDayProblem("clear", day("2026-12-08"), there, today)).toBe('dayNotBefore|{"date":"09-12-2026"}');
    expect(stepDayProblem("clear", day("2026-12-09"), there, today)).toBeNull();
    expect(stepDayProblem("bounce", today, there, today)).toBeNull();
  });

  it("goes to the bank again only after it bounced", () => {
    const back = cheque({ status: "BOUNCED", depositedOn: day("2026-12-21"), bouncedOn: day("2026-12-23") });
    expect(stepDayProblem("deposit", day("2026-12-22"), back, today)).toBe('dayNotBefore|{"date":"23-12-2026"}');
    expect(stepDayProblem("deposit", day("2026-12-23"), back, today)).toBeNull();
  });
});
