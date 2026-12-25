import { describe, expect, it } from "vitest";
import { fieldErrorsOf } from "@/lib/validation";
import { editItemHref, returnHref } from "./list-url";
import { ITEM_FIELDS, itemSchema } from "./schemas";

const form = (values: Partial<Record<(typeof ITEM_FIELDS)[number], string>> = {}) => ({
  ...Object.fromEntries(ITEM_FIELDS.map((field) => [field, ""])),
  name: "Polo T-shirt",
  unit: "PCS",
  gstRate: "5",
  ...values,
});
const errorsOf = (values: Parameters<typeof form>[0]) => {
  const result = itemSchema.safeParse(form(values));
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("itemSchema", () => {
  it("needs a name, a unit and a GST rate; the rest becomes null", () => {
    expect(itemSchema.parse(form())).toEqual({
      name: "Polo T-shirt",
      unit: "PCS",
      gstRate: "5",
      defaultRate: null,
      hsnCode: null,
      category: null,
      description: null,
    });
    expect(errorsOf({ name: "  ", unit: "BOX", gstRate: "" })).toEqual({
      name: "required",
      unit: "invalidChoice",
      gstRate: "pickGstRate",
    });
  });

  it("doesn't take GST rates that have ended", () => {
    expect(errorsOf({ gstRate: "12" })).toEqual({ gstRate: "pickGstRate" });
    expect(errorsOf({ gstRate: "28" })).toEqual({ gstRate: "pickGstRate" });
  });

  it("tidies the name and category, and reads the rate", () => {
    const data = itemSchema.parse(form({ name: " Polo   T-shirt ", category: " Job  work ", defaultRate: "₹ 1,250.50" }));
    expect(data).toMatchObject({ name: "Polo T-shirt", category: "Job work" });
    expect(data.defaultRate?.toFixed(2)).toBe("1250.50");
    expect(errorsOf({ defaultRate: "-5" })).toEqual({ defaultRate: "invalidAmount" });
    expect(errorsOf({ name: "x".repeat(151), category: "x".repeat(61) })).toEqual({ name: "tooLong", category: "tooLong" });
  });

  it("takes an HSN or SAC of 4, 6 or 8 digits", () => {
    for (const [typed, saved] of [["6109", "6109"], ["6109.10", "610910"], ["6109 10 00", "61091000"], ["998821", "998821"]]) {
      expect(itemSchema.parse(form({ hsnCode: typed })).hsnCode).toBe(saved);
    }
    for (const typed of ["610", "61091", "5806A", "610910001"]) expect(errorsOf({ hsnCode: typed })).toEqual({ hsnCode: "invalidHsn" });
  });
});

describe("returning to the list", () => {
  it("comes back to the same search, chip and page", () => {
    const href = editItemHref("abc", { q: "T-shirt & more", category: "Kids wear", show: "", page: 3 });
    const list = new URL(href, "http://localhost").searchParams.get("list")!;
    expect(returnHref({ list })).toBe("/items?q=T-shirt+%26+more&category=Kids+wear&page=3");
    expect(editItemHref("abc")).toBe("/items/abc/edit");
  });

  it("can't be made to lead anywhere else", () => {
    expect(returnHref({ list: "https://example.com/?next=//evil" })).toBe("/items");
    expect(returnHref({})).toBe("/items");
  });
});
