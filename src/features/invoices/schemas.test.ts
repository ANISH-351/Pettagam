import { describe, expect, it } from "vitest";
import { decodeError, fieldErrorsOf } from "@/lib/validation";
import { invoiceDateProblem, invoiceSchema, nextOldNumber, oldDueSchema } from "./schemas";

const day = (text: string) => new Date(`${text}T00:00:00Z`);
const today = day("2027-04-03");
const none = { before: null, after: null };
const key = (coded: string | null) => coded && decodeError(coded).key;
const invoice = (number: string, date: string) => ({ number, invoiceDate: day(date) });

describe("invoiceDateProblem", () => {
  it("a new invoice: from the last one until today", () => {
    const last = { before: invoice("INV-2627-0044", "2027-03-31"), after: null };
    expect(invoiceDateProblem(day("2027-03-31"), today, last)).toBeNull(); // the old year, after 1 April
    expect(invoiceDateProblem(today, today, last)).toBeNull();
    expect(invoiceDateProblem(day("2027-03-30"), today, last)).toBe('beforeLastInvoice|{"number":"INV-2627-0044","date":"31-03-2027"}');
    expect(key(invoiceDateProblem(day("2027-04-04"), today, last))).toBe("dayInFuture");
    expect(key(invoiceDateProblem(day("2026-04-02"), today, none))).toBe("dayTooOld");
  });
  it("a saved one: between its neighbours, in the year of its number", () => {
    const between = { before: invoice("INV-2728-0001", "2027-04-01"), after: invoice("INV-2728-0003", "2027-04-02") };
    const saved = day("2027-04-02");
    expect(invoiceDateProblem(day("2027-04-01"), today, between, saved)).toBeNull();
    expect(key(invoiceDateProblem(day("2027-04-03"), today, between, saved))).toBe("afterNextInvoice");
    expect(key(invoiceDateProblem(day("2027-03-31"), today, none, saved))).toBe("otherFinancialYear");
    expect(invoiceDateProblem(day("2026-01-01"), today, none, day("2026-01-01"))).toBeNull(); // unchanged stays allowed
  });
});

describe("invoiceSchema", () => {
  const form = { invoiceDate: "2026-12-25", dueDate: "2027-01-24", buyerPoNumber: "", shipToAddress: "", notes: " ", terms: "" };
  const errors = (values: Partial<typeof form>) => {
    const parsed = invoiceSchema.safeParse({ ...form, ...values });
    return parsed.success ? {} : Object.fromEntries(Object.entries(fieldErrorsOf(parsed.error)).map(([field, text]) => [field, key(text)]));
  };
  it("the due date is from the day itself up to a year later", () => {
    expect(errors({})).toEqual({});
    expect(errors({ dueDate: "2026-12-25" })).toEqual({});
    expect(errors({ dueDate: "2026-12-24" })).toEqual({ dueDate: "dueBeforeInvoice" });
    expect(errors({ dueDate: "2027-12-26" })).toEqual({ dueDate: "dueTooFar" });
    expect(errors({ dueDate: "" })).toEqual({ dueDate: "pickDay" });
  });
});

describe("old dues", () => {
  const errors = (values: Record<string, string>) => {
    const parsed = oldDueSchema(today).safeParse({ invoiceDate: "2026-01-15", amount: "1,25,000", number: "", ...values });
    return parsed.success ? {} : Object.fromEntries(Object.entries(fieldErrorsOf(parsed.error)).map(([field, text]) => [field, key(text)]));
  };
  it("need a day that is over and an amount", () => {
    expect(errors({})).toEqual({});
    expect(errors({ amount: "0" })).toEqual({ amount: "moreThanZero" });
    expect(errors({ amount: "" })).toEqual({ amount: "required" });
    expect(errors({ invoiceDate: "2027-04-04" })).toEqual({ invoiceDate: "dayInFuture" });
    expect(errors({ invoiceDate: "0206-01-15" })).toEqual({ invoiceDate: "yearTooOld" });
    expect(errors({ number: "x".repeat(21) })).toEqual({ number: "tooLong" });
  });
  it("nextOldNumber", () => {
    expect(nextOldNumber([])).toBe("OLD-0001");
    expect(nextOldNumber(["512", "OLD-0003", "OLD-0001", "OLD-12"])).toBe("OLD-0004");
  });
});
