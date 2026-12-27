import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { fieldErrorsOf } from "@/lib/validation";
import { bounceSchema, chequeSchema } from "./schemas";

const today = parseISODate("2026-12-26") as Date;
const errors = (over: Record<string, string>, gotOn: string | null = "2026-12-26") => {
  const result = chequeSchema(today, gotOn ? parseISODate(gotOn) : null).safeParse({ chequeNumber: "004512", bankName: "Indian Bank", chequeDate: "2027-01-25", ...over });
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("a cheque", () => {
  it("has a number of six digits, a bank and a date", () => {
    expect(errors({})).toEqual({});
    expect(chequeSchema(today, today).parse({ chequeNumber: " 004 512 ", bankName: " Indian Bank ", chequeDate: "2027-01-25" })).toMatchObject({
      chequeNumber: "004512",
      bankName: "Indian Bank",
    });
    expect(errors({ chequeNumber: "", bankName: " ", chequeDate: "" })).toEqual({ chequeNumber: "required", bankName: "required", chequeDate: "pickDay" });
    for (const chequeNumber of ["4512", "0045123", "00451a", "-04512"]) expect(errors({ chequeNumber })).toEqual({ chequeNumber: "chequeNumber" });
  });

  it("can be dated up to a year ahead", () => {
    expect(errors({ chequeDate: "2027-12-26" })).toEqual({});
    expect(errors({ chequeDate: "2027-12-27" })).toEqual({ chequeDate: 'dayTooFar|{"days":365}' });
  });

  it("is not too old on the day we got it", () => {
    expect(errors({ chequeDate: "2026-09-26" })).toEqual({});
    expect(errors({ chequeDate: "2026-09-25" })).toEqual({ chequeDate: 'chequeTooOld|{"date":"25-12-2026"}' });
    expect(errors({ chequeDate: "2026-09-25" }, "2026-12-25")).toEqual({});
    expect(errors({ chequeDate: "2026-09-25" }, null)).toEqual({ chequeDate: 'chequeTooOld|{"date":"25-12-2026"}' });
  });

  it("doesn't bounce without a reason", () => {
    const result = bounceSchema.safeParse({ date: "2026-12-26", reason: " " });
    expect(result.success ? {} : fieldErrorsOf(result.error)).toEqual({ reason: "required" });
  });
});
