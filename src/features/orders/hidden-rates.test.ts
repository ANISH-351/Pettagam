import { describe, expect, it } from "vitest";
import type { LineValues } from "@/features/documents/lines";
import { putInRates, type SavedRate } from "./hidden-rates";

const line = (values: Partial<LineValues>): LineValues => ({
  key: "n1",
  itemId: "polo",
  description: "",
  qty: "100",
  rate: "",
  discountType: "PERCENT",
  discountValue: "",
  gstRate: "5",
  ...values,
});
const saved: SavedRate = { itemId: "polo", qty: "100", rate: "272", discountType: "PERCENT", discountValue: "2", gstRate: "5.00" };
const items = new Map([
  ["polo", { defaultRate: "285", gstRate: "5" }],
  ["sample", { defaultRate: null, gstRate: "18" }],
]);

describe("an order written by someone who sees no rates", () => {
  it("keeps the rate, discount and GST of a line that was there", () => {
    const { values, toCheck } = putInRates([line({ key: "s1", qty: "250", description: "Navy" })], [saved], items, {});
    expect(values[0]).toMatchObject({ qty: "250", description: "Navy", rate: "272.00", discountType: "PERCENT", discountValue: "2.00", gstRate: "5" });
    expect(toCheck).toBe(false);
  });

  it("ignores rates that are sent anyway", () => {
    const sent = { rate: "1", discountType: "AMOUNT", discountValue: "99", gstRate: "0" } as const;
    expect(putInRates([line({ key: "s1", ...sent })], [saved], items, {}).values[0]).toMatchObject({ rate: "272.00", discountValue: "2.00", gstRate: "5" });
    expect(putInRates([line(sent)], [], items, {}).values[0]).toMatchObject({ rate: "285.00", discountValue: "", gstRate: "5" });
  });

  it("gives a new line the rate from the list, and asks for a check", () => {
    const last = { polo: { rate: "250", discountType: null, discountValue: null } };
    const { values, toCheck } = putInRates([line({})], [saved], items, last);
    expect(values[0]).toMatchObject({ rate: "285.00", discountValue: "" });
    expect(toCheck).toBe(true);
  });

  it("takes the last rate when the list has none, and ₹0.00 when there is none either", () => {
    const last = { sample: { rate: "500", discountType: "PERCENT", discountValue: "10" } } as const;
    expect(putInRates([line({ itemId: "sample" })], [], items, last).values[0]).toMatchObject({ rate: "500.00", discountValue: "10.00", gstRate: "18" });
    expect(putInRates([line({ itemId: "sample" })], [], items, {}).values[0]).toMatchObject({ rate: "0.00", discountValue: "" });
  });

  it("doesn't take a line's name for another item", () => {
    const { values, toCheck } = putInRates([line({ key: "s1", itemId: "sample" })], [saved], items, {});
    expect(values[0]).toMatchObject({ rate: "0.00", gstRate: "18" });
    expect(toCheck).toBe(true);
  });

  it("asks for a check when a ₹ discount was agreed for another quantity, and never exceeds the line", () => {
    const off: SavedRate = { ...saved, discountType: "AMOUNT", discountValue: "500" };
    expect(putInRates([line({ key: "s1", qty: "100" })], [off], items, {}).toCheck).toBe(false);
    expect(putInRates([line({ key: "s1", qty: "1,200" })], [off], items, {})).toMatchObject({ toCheck: true, values: [{ discountValue: "500.00" }] });
    expect(putInRates([line({ key: "s1", qty: "1" })], [off], items, {})).toMatchObject({ toCheck: true, values: [{ discountValue: "272.00" }] });
  });
});
