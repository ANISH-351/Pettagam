import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { fieldErrorsOf } from "@/lib/validation";
import { cancelSchema, fromQuoteSchema, orderSchema } from "./schemas";

const today = parseISODate("2026-12-25")!;
const good = { orderDate: "2026-12-25", deliveryDate: "2027-01-08", buyerPoNumber: " PO/118 ", notes: "" };

const errors = (values: Partial<typeof good>, saved?: string) => {
  const result = orderSchema(today, saved ? parseISODate(saved)! : undefined).safeParse({ ...good, ...values });
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("the order form", () => {
  it("takes a normal order", () => {
    expect(orderSchema(today).parse(good)).toEqual({
      orderDate: today,
      deliveryDate: parseISODate("2027-01-08"),
      buyerPoNumber: "PO/118",
      notes: null,
    });
  });

  it("wants a delivery date, not before the order and at most a year ahead", () => {
    expect(errors({ deliveryDate: "" })).toEqual({ deliveryDate: "pickDay" });
    expect(errors({ deliveryDate: "other" })).toEqual({ deliveryDate: "pickDay" });
    expect(errors({ deliveryDate: "2026-12-24" })).toEqual({ deliveryDate: "deliveryBeforeOrder" });
    expect(errors({ deliveryDate: "2026-12-25" })).toEqual({});
    expect(errors({ deliveryDate: "2027-12-25" })).toEqual({});
    expect(errors({ deliveryDate: "2027-12-26" })).toEqual({ deliveryDate: 'dayTooFar|{"days":365}' });
  });

  it("takes an order from an earlier day, not from tomorrow", () => {
    expect(errors({ orderDate: "2026-12-01", deliveryDate: "2026-12-20" })).toEqual({});
    expect(errors({ orderDate: "2026-12-26" })).toEqual({ orderDate: "dayInFuture" });
    expect(errors({ orderDate: "2025-12-24" })).toEqual({ orderDate: 'dayTooOld|{"days":365}' });
    expect(errors({ orderDate: "2025-12-24" }, "2025-12-24")).toEqual({});
  });

  it("dates an order from a quotation today", () => {
    const result = fromQuoteSchema(today).safeParse({ deliveryDate: "2026-12-24", buyerPoNumber: "", notes: "" });
    expect(result.success ? {} : fieldErrorsOf(result.error)).toEqual({ deliveryDate: "deliveryBeforeOrder" });
  });

  it("wants a reason for cancelling", () => {
    const result = cancelSchema.safeParse({ reason: "  " });
    expect(result.success ? {} : fieldErrorsOf(result.error)).toEqual({ reason: "required" });
  });
});
