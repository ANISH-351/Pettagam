import { describe, expect, it } from "vitest";
import type { Unit } from "@/generated/prisma/enums";
import { chargesGst, checkLines, documentTotals, lineSummary, netRate, parseLines, readableLine, type LineValues } from "./lines";

const items = new Map<string, { unit: Unit }>([
  ["polo", { unit: "PCS" }],
  ["fabric", { unit: "KGS" }],
]);
const line = (values: Partial<LineValues> = {}): LineValues => ({
  key: "a",
  itemId: "polo",
  description: "",
  qty: "500",
  rate: "185",
  discountType: "PERCENT",
  discountValue: "",
  gstRate: "5",
  ...values,
});
const errorsOf = (values: Partial<LineValues>) => checkLines([line(values)], items).errors;
const rules = { taxType: "INTRA_STATE", withGst: true, roundOffTotal: true } as const;

describe("parseLines", () => {
  it("takes what the form sends", () => {
    expect(parseLines(JSON.stringify([line()]))).toEqual([line()]);
    expect(parseLines("[]")).toEqual([]);
  });

  it("refuses anything else", () => {
    expect(parseLines("")).toBeNull();
    expect(parseLines("{}")).toBeNull();
    expect(parseLines(JSON.stringify([{ ...line(), qty: 5 }]))).toBeNull();
    expect(parseLines(JSON.stringify([{ ...line(), key: "a.b" }]))).toBeNull();
    expect(parseLines(JSON.stringify(Array.from({ length: 101 }, () => line())))).toBeNull();
  });
});

describe("checkLines", () => {
  it("turns typed text into numbers", () => {
    const { lines, errors } = checkLines([line({ qty: "1,200", rate: "₹ 1,185.50", description: " Navy \r\n S-100 " })], items);
    expect(errors).toEqual({});
    expect(lines[0]).toMatchObject({ itemId: "polo", description: "Navy \n S-100", discountType: null, discountValue: null, gstRate: "5" });
    expect([lines[0].qty.toString(), lines[0].rate.toString()]).toEqual(["1200", "1185.5"]);
  });

  it("needs a line, and an item of this company", () => {
    expect(checkLines([], items).errors).toEqual({ lines: "noLines" });
    expect(errorsOf({ itemId: "someone-elses" })).toEqual({ "lines.a.itemId": "itemGone" });
  });

  it("checks quantity by unit, and the rate", () => {
    expect(errorsOf({ qty: "1.5" })).toEqual({ "lines.a.qty": "wholeNumber" });
    expect(errorsOf({ itemId: "fabric", qty: "1.5" })).toEqual({});
    expect(errorsOf({ qty: "", rate: "" })).toEqual({ "lines.a.qty": "required", "lines.a.rate": "required" });
    expect(errorsOf({ rate: "0" })).toEqual({});
    expect(errorsOf({ rate: "abc" })).toEqual({ "lines.a.rate": "invalidAmount" });
    expect(errorsOf({ gstRate: "12" })).toEqual({ "lines.a.gstRate": "pickGstRate" });
  });

  it("a discount can't be more than the line", () => {
    expect(errorsOf({ discountValue: "100" })).toEqual({});
    expect(errorsOf({ discountValue: "100.01" })).toEqual({ "lines.a.discountValue": "percentTooHigh" });
    expect(errorsOf({ discountType: "AMOUNT", discountValue: "92500" })).toEqual({});
    expect(errorsOf({ discountType: "AMOUNT", discountValue: "92500.01" })).toEqual({ "lines.a.discountValue": "discountTooLarge" });
    // An empty or a zero discount is no discount.
    expect(checkLines([line({ discountValue: "0" })], items).lines[0]).toMatchObject({ discountType: null, discountValue: null });
  });

  it("refuses an amount the database can't hold", () => {
    expect(errorsOf({ qty: "999999999", rate: "999999" })).toEqual({ "lines.a.rate": "amountTooLarge" });
  });

  it("names every line with a mistake", () => {
    const { errors } = checkLines([line({ key: "x", qty: "0" }), line({ key: "y" }), line({ key: "z", rate: "" })], items);
    expect(errors).toEqual({ "lines.x.qty": "moreThanZero", "lines.z.rate": "required" });
  });
});

describe("documentTotals", () => {
  // By hand: 500 × 185 = 92,500 − 5% (4,625) = 87,875, GST 5% = 2,196.875 → 2,196.88 twice.
  // 12.5 × 640.40 = 8,005 − ₹5 = 8,000, GST 18% = 720 twice. Together 95,875 + 5,833.76 = 101,708.76.
  const { lines } = checkLines(
    [
      line({ discountValue: "5" }),
      line({ key: "b", itemId: "fabric", qty: "12.5", rate: "640.40", discountType: "AMOUNT", discountValue: "5", gstRate: "18" }),
    ],
    items,
  );
  const plain = (totals: object) => Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, value.toFixed(2)]));

  it("matches a calculation by hand", () => {
    expect(plain(documentTotals(lines, rules).totals)).toEqual({
      subTotal: "100505.00",
      discountTotal: "4630.00",
      taxableTotal: "95875.00",
      cgstTotal: "2916.88",
      sgstTotal: "2916.88",
      igstTotal: "0.00",
      roundOff: "0.24",
      grandTotal: "101709.00",
    });
  });

  it("to another state it is IGST, rounded once", () => {
    const { totals } = documentTotals(lines, { ...rules, taxType: "INTER_STATE", roundOffTotal: false });
    // 87,875 × 5% = 4,393.75 and 8,000 × 18% = 1,440
    expect(plain(totals)).toMatchObject({ cgstTotal: "0.00", igstTotal: "5833.75", roundOff: "0.00", grandTotal: "101708.75" });
  });

  it("a company without GSTIN charges no GST", () => {
    const { totals } = documentTotals(lines, { ...rules, withGst: false });
    expect(plain(totals)).toMatchObject({ cgstTotal: "0.00", sgstTotal: "0.00", igstTotal: "0.00", grandTotal: "95875.00" });
  });

  it("a saved one tells whether GST was left out", () => {
    const saved = (rates: string[], withGst: boolean, rate = "100") => {
      const { lines } = checkLines(rates.map((gstRate, i) => line({ key: `k${i}`, gstRate, rate })), items);
      return documentTotals(lines, { ...rules, withGst }).lines.map((result, i) => ({ ...result, gstRate: rates[i] }));
    };
    expect(chargesGst(saved(["5", "0"], true))).toBe(true);
    expect(chargesGst(saved(["5", "0"], false))).toBe(false);
    expect(chargesGst(saved(["0", "0"], true))).toBe(true); // 0% on purpose
    expect(chargesGst(saved(["5"], true, "0"))).toBe(true); // a free sample
  });

  it("says when the total is too large to save", () => {
    const big = checkLines([line({ qty: "999999999", rate: "999" }), line({ key: "b", qty: "999999999", rate: "999" })], items).lines;
    expect(documentTotals(big, rules).tooLarge).toBe(true);
    expect(documentTotals(lines, rules).tooLarge).toBe(false);
  });
});

describe("while typing", () => {
  it("counts what can be read already", () => {
    const read = (values: Partial<LineValues>) => {
      const { qty, rate, discountValue, gstRate } = readableLine(line(values));
      return [qty.toString(), rate.toString(), discountValue?.toString() ?? null, gstRate];
    };
    expect(read({ qty: "12.", rate: "185." })).toEqual(["12", "185", null, "5"]);
    expect(read({ qty: "", rate: "-", discountValue: "x", gstRate: "" })).toEqual(["0", "0", null, "0"]);
  });

  it("the garment limit is compared with the price after discount", () => {
    const jacket = readableLine(line({ qty: "10", rate: "2850", discountValue: "15", gstRate: "18" }));
    const { lines } = documentTotals([jacket], rules);
    expect(netRate(jacket, lines[0]).toString()).toBe("2422.5");
    expect(netRate(readableLine(line({ qty: "" })), lines[0]).toString()).toBe("185");
  });
});

describe("lineSummary", () => {
  it("is one readable line", () => {
    const { lines } = checkLines([line({ qty: "1200", discountValue: "2.5" }), line({ key: "b", discountType: "AMOUNT", discountValue: "50" })], items);
    expect(lineSummary(lines[0], "pcs")).toBe("1,200 pcs × ₹185.00 − 2.5%, GST 5%");
    expect(lineSummary(lines[1], "pcs")).toBe("500 pcs × ₹185.00 − ₹50.00, GST 5%");
  });
});
