import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { fieldErrorsOf } from "@/lib/validation";
import { quoteSchema } from "./schemas";

const day = (text: string) => parseISODate(text) as Date;
const today = day("2026-12-25");
const form = { quoteDate: "2026-12-25", validUntil: "2027-01-09", notes: "", terms: "" };
const errorsOf = (values: Partial<typeof form>, saved?: Date) => {
  const result = quoteSchema(today, saved).safeParse({ ...form, ...values });
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("quoteSchema", () => {
  it("takes dates, notes and terms", () => {
    expect(quoteSchema(today).parse({ ...form, notes: " Pack in 10s \r\n", terms: "50% advance\r\nBalance on delivery" })).toEqual({
      quoteDate: today,
      validUntil: day("2027-01-09"),
      notes: "Pack in 10s",
      terms: "50% advance\nBalance on delivery",
    });
  });

  it("needs both days", () => {
    expect(errorsOf({ quoteDate: "", validUntil: "2027-02-30" })).toEqual({ quoteDate: "pickDay", validUntil: "pickDay" });
  });

  it("is valid from its own day up to a year", () => {
    expect(errorsOf({ validUntil: "2026-12-25" })).toEqual({});
    expect(errorsOf({ validUntil: "2026-12-24" })).toEqual({ validUntil: "validBeforeDate" });
    expect(errorsOf({ validUntil: "2027-12-25" })).toEqual({});
    expect(errorsOf({ validUntil: "2027-12-26" })).toEqual({ validUntil: 'validTooLong|{"days":365}' });
  });

  it("catches a wrong year, but keeps the date a draft already has", () => {
    expect(errorsOf({ quoteDate: "2027-12-25", validUntil: "2027-12-30" })).toEqual({ quoteDate: 'dayTooFar|{"days":30}' });
    const old = { quoteDate: "2025-12-01", validUntil: "2025-12-16" };
    expect(errorsOf(old)).toEqual({ quoteDate: 'dayTooOld|{"days":365}' });
    expect(errorsOf(old, day("2025-12-01"))).toEqual({});
  });
});
