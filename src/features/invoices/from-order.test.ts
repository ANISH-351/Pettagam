import { describe, expect, it } from "vitest";
import { calculateLine } from "@/lib/gst";
import { D } from "@/lib/money";
import { billedStamp, billedState, followQuantity, moreThanOrdered, openQty, orderItemOf, orderLineKey, shareOfDiscount, type Ordered } from "./from-order";

const ordered = (values: Partial<Ordered> = {}): Ordered => ({
  qty: "1000", billed: "0", rate: "178.00", discountType: null, discountValue: null, billedDiscount: "0", ...values,
});

it("names of lines", () => {
  expect(orderItemOf(orderLineKey("abc"))).toBe("abc");
  expect(orderItemOf("n1")).toBeNull();
});

describe("what is still to bill", () => {
  it("is what was ordered less what is billed, never below nothing", () => {
    expect(openQty(ordered({ billed: "400" })).toString()).toBe("600");
    expect(openQty(ordered({ billed: "1020" })).toString()).toBe("0");
    expect(moreThanOrdered(ordered({ billed: "400" }), "600")).toBeNull();
    expect(moreThanOrdered(ordered({ billed: "400" }), "620")?.toString()).toBe("20");
    expect(moreThanOrdered(ordered({ billed: "1020" }), "5")?.toString()).toBe("5");
  });
  it("billedState", () => {
    const line = (qty: string, invoicedQty: string) => ({ qty, invoicedQty });
    expect(billedState([line("10", "0"), line("5", "0")])).toBe("none");
    expect(billedState([line("10", "10"), line("5", "0")])).toBe("part");
    expect(billedState([line("10", "10"), line("5", "5.5")])).toBe("all");
  });
  it("billedStamp doesn't depend on the order of the lines", () => {
    expect(billedStamp([{ id: "b", invoicedQty: "1" }, { id: "a", invoicedQty: "0.5" }])).toBe("a:0.500,b:1.000");
  });
});

describe("a discount in rupees", () => {
  const line = ordered({ discountType: "AMOUNT", discountValue: "500" });
  it("is shared by quantity, and a percentage stays as it is", () => {
    expect(shareOfDiscount(line, "400")).toBe("200.00");
    expect(shareOfDiscount(ordered({ discountType: "PERCENT", discountValue: "5" }), "400")).toBe("5");
    expect(shareOfDiscount(ordered(), "400")).toBe("");
  });
  it("adds up to the whole over three uneven parts, also when more is billed", () => {
    const three = { ...line, qty: "3" };
    const first = shareOfDiscount(three, "1");
    const second = shareOfDiscount({ ...three, billed: "1", billedDiscount: first }, "1");
    const last = shareOfDiscount({ ...three, billed: "2", billedDiscount: new D(first).plus(second).toFixed(2) }, "1");
    expect([first, second, last]).toEqual(["166.67", "166.67", "166.66"]);
    expect(shareOfDiscount({ ...three, billed: "2", billedDiscount: "333.34" }, "4")).toBe("166.66");
  });
  it("the parts add up to the line of the order", () => {
    const whole = calculateLine({ qty: "7", rate: "33.33", gstRate: "5", discountType: "AMOUNT", discountValue: "10" }, "INTER_STATE");
    const from = ordered({ qty: "7", rate: "33.33", discountType: "AMOUNT", discountValue: "10" });
    const a = shareOfDiscount(from, "3");
    const b = shareOfDiscount({ ...from, billed: "3", billedDiscount: a }, "4");
    const part = (qty: string, discountValue: string) =>
      calculateLine({ qty, rate: "33.33", gstRate: "5", discountType: "AMOUNT", discountValue }, "INTER_STATE").taxableAmount;
    expect(part("3", a).plus(part("4", b)).toString()).toBe(whole.taxableAmount.toString());
  });
});

describe("followQuantity", () => {
  const from = { "o-1": ordered({ discountType: "AMOUNT" as const, discountValue: "500" }) };
  const typed = (qty: string, discountValue: string, key = "o-1") => ({ key, qty, discountType: "AMOUNT" as const, discountValue });
  it("moves a discount nobody touched, and leaves one that was typed", () => {
    expect(followQuantity([typed("1000", "500.00")], [typed("400", "500.00")], from)[0].discountValue).toBe("200.00");
    expect(followQuantity([typed("1000", "450")], [typed("400", "450")], from)[0].discountValue).toBe("450");
    expect(followQuantity([typed("1000", "500.00", "n1")], [typed("400", "500.00", "n1")], from)[0].discountValue).toBe("500.00");
  });
  it("comes back after the field was emptied for a moment", () => {
    const empty = followQuantity([typed("1000", "500.00")], [typed("", "500.00")], from);
    expect(empty[0].discountValue).toBe("0.00");
    expect(followQuantity(empty, [{ ...empty[0], qty: "400" }], from)[0].discountValue).toBe("200.00");
  });
});
