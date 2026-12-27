import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { D } from "@/lib/money";
import { fieldErrorsOf } from "@/lib/validation";
import { advanceSchema, paymentSchema, reachesCashLimit, readBills } from "./schemas";

const today = parseISODate("2026-12-25")!;
const good = { amount: "₹ 50,000", paymentDate: "2026-12-25", mode: "UPI", reference: " 4412 ", note: "" };
const errors = (values: Partial<typeof good>) => {
  const result = advanceSchema(today).safeParse({ ...good, ...values });
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("recording an advance", () => {
  it("takes a normal one", () => {
    const { amount, ...rest } = advanceSchema(today).parse(good);
    expect(amount.toFixed(2)).toBe("50000.00");
    expect(rest).toEqual({ paymentDate: today, mode: "UPI", reference: "4412", note: null });
  });

  it("wants an amount above zero", () => {
    expect(errors({ amount: "" })).toEqual({ amount: "required" });
    expect(errors({ amount: "0.00" })).toEqual({ amount: "moreThanZero" });
    expect(errors({ amount: "-5" })).toEqual({ amount: "invalidAmount" });
  });

  it("wants a day that has come, and a way it was paid", () => {
    expect(errors({ paymentDate: "2026-12-26" })).toEqual({ paymentDate: "dayInFuture" });
    expect(errors({ paymentDate: "2025-12-24" })).toEqual({ paymentDate: 'dayTooOld|{"days":365}' });
    expect(errors({ mode: "" })).toEqual({ mode: "invalidChoice" });
    expect(errors({ mode: "CHEQUE" })).toEqual({}); // its own fields: features/cheques/schemas.ts
    expect(errors({ mode: "BARTER" })).toEqual({ mode: "invalidChoice" });
  });
});

describe("recording a payment", () => {
  const payment = { ...good, tdsAmount: "", discountAmount: "" };
  const problems = (values: Partial<typeof payment>, freeDiscount = false) => {
    const result = paymentSchema(today, { freeDiscount }).safeParse({ ...payment, ...values });
    return result.success ? {} : fieldErrorsOf(result.error);
  };

  it("reads TDS and discount, empty as nothing", () => {
    const { tdsAmount, discountAmount } = paymentSchema(today, { freeDiscount: true }).parse({ ...payment, tdsAmount: "1,000.50" });
    expect([tdsAmount.toFixed(2), discountAmount.toFixed(2)]).toEqual(["1000.50", "0.00"]);
    expect(problems({ tdsAmount: "-1" })).toEqual({ tdsAmount: "invalidAmount" });
  });

  it("wants a note for a discount, not from the owner", () => {
    expect(problems({ discountAmount: "500" })).toEqual({ note: "discountNote" });
    expect(problems({ discountAmount: "500", note: "  " })).toEqual({ note: "discountNote" });
    expect(problems({ discountAmount: "500", note: "Two pieces were stained" })).toEqual({});
    expect(problems({ discountAmount: "500" }, true)).toEqual({});
    expect(problems({ tdsAmount: "500" })).toEqual({});
  });

  it("wants money: TDS alone is no payment", () => {
    expect(problems({ amount: "", tdsAmount: "500" })).toEqual({ amount: "required" });
  });
});

describe("the bills a payment is for", () => {
  it("reads them and drops those that get nothing", () => {
    const bills = readBills('[{"id":"a","amount":"1500.50"},{"id":"b","amount":"0.00"}]');
    expect([...bills!].map(([id, amount]) => [id, amount.toFixed(2)])).toEqual([["a", "1500.50"]]);
    expect(readBills("[]")?.size).toBe(0);
  });

  it("refuses anything else", () => {
    for (const json of ["", "null", "{}", '[{"id":"a"}]', '[{"id":"a","amount":"-5"}]', '[{"id":"a","amount":"1e9"}]', '[{"id":"a","amount":5}]', '[{"id":"a","amount":"1.005"}]', '[{"id":"a","amount":"1"},{"id":"a","amount":"2"}]']) {
      expect(readBills(json), json).toBeNull();
    }
  });
});

it("warns about cash from two lakh on", () => {
  expect(reachesCashLimit(new D("199999.99"))).toBe(false);
  expect(reachesCashLimit(new D(200000))).toBe(true);
});
