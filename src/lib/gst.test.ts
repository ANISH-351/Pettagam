import { describe, expect, it } from "vitest";
import { calculateDocument, calculateLine, expectedGarmentRate, gstRateText, placeOfSupply, taxTypeFor } from "./gst";

const money = (value: { toFixed(dp: number): string }) => value.toFixed(2);

describe("place of supply and tax type", () => {
  it("uses the state from the customer's GSTIN first", () => {
    expect(
      placeOfSupply({ customerGstin: "27AAPFU0939F1ZV", customerStateCode: "33", companyStateCode: "33" }),
    ).toBe("27");
  });

  it("falls back to the customer's state, then the company's state", () => {
    expect(placeOfSupply({ customerStateCode: "29", companyStateCode: "33" })).toBe("29");
    expect(placeOfSupply({ companyStateCode: "33" })).toBe("33");
  });

  it("splits same-state tax and uses IGST across states", () => {
    expect(taxTypeFor("33", "33")).toBe("INTRA_STATE");
    expect(taxTypeFor("33", "29")).toBe("INTER_STATE");
  });
});

describe("calculateLine", () => {
  it("splits 5% into CGST + SGST within the state", () => {
    const line = calculateLine({ qty: 100, rate: "185", gstRate: 5 }, "INTRA_STATE");
    expect(money(line.grossAmount)).toBe("18500.00");
    expect(money(line.cgstAmount)).toBe("462.50");
    expect(money(line.sgstAmount)).toBe("462.50");
    expect(money(line.igstAmount)).toBe("0.00");
    expect(money(line.lineTotal)).toBe("19425.00");
  });

  it("charges IGST to another state, with decimal quantities", () => {
    const line = calculateLine({ qty: "12.5", rate: "412.40", gstRate: 18 }, "INTER_STATE");
    expect(money(line.grossAmount)).toBe("5155.00");
    expect(money(line.igstAmount)).toBe("927.90");
    expect(money(line.lineTotal)).toBe("6082.90");
  });

  it("applies a percentage discount before tax", () => {
    const line = calculateLine(
      { qty: 100, rate: 185, gstRate: 5, discountType: "PERCENT", discountValue: 10 },
      "INTRA_STATE",
    );
    expect(money(line.discountAmount)).toBe("1850.00");
    expect(money(line.taxableAmount)).toBe("16650.00");
    expect(money(line.cgstAmount)).toBe("416.25");
    expect(money(line.lineTotal)).toBe("17482.50");
  });

  it("never discounts more than the line is worth", () => {
    const line = calculateLine(
      { qty: 1, rate: 300, gstRate: 5, discountType: "AMOUNT", discountValue: 500 },
      "INTRA_STATE",
    );
    expect(money(line.discountAmount)).toBe("300.00");
    expect(money(line.lineTotal)).toBe("0.00");
  });

  it("rounds each half of the tax to the paisa, so CGST always equals SGST", () => {
    const line = calculateLine({ qty: 3, rate: "33.33", gstRate: 5 }, "INTRA_STATE");
    expect(money(line.grossAmount)).toBe("99.99");
    expect(money(line.cgstAmount)).toBe("2.50");
    expect(money(line.sgstAmount)).toBe("2.50");
    expect(money(line.lineTotal)).toBe("104.99");
  });

  it("handles 0% items", () => {
    const line = calculateLine({ qty: 10, rate: 50, gstRate: 0 }, "INTRA_STATE");
    expect(money(line.lineTotal)).toBe("500.00");
  });
});

describe("calculateDocument", () => {
  const lines = [
    { qty: 100, rate: 185, gstRate: 5, discountType: "PERCENT" as const, discountValue: 10 },
    { qty: "2.5", rate: "412.40", gstRate: 18 },
  ];

  it("adds up the lines and rounds the total to the rupee", () => {
    const { totals } = calculateDocument({ lines, taxType: "INTRA_STATE", roundOffTotal: true });
    // line 1: taxable 16650.00, CGST 416.25, SGST 416.25
    // line 2: taxable 1031.00, CGST 92.79, SGST 92.79
    expect(money(totals.subTotal)).toBe("19531.00");
    expect(money(totals.discountTotal)).toBe("1850.00");
    expect(money(totals.taxableTotal)).toBe("17681.00");
    expect(money(totals.cgstTotal)).toBe("509.04");
    expect(money(totals.sgstTotal)).toBe("509.04");
    expect(money(totals.roundOff)).toBe("-0.08");
    expect(money(totals.grandTotal)).toBe("18699.00");
  });

  it("rounds half a rupee up", () => {
    const { totals } = calculateDocument({
      lines: [{ qty: 100, rate: 185, gstRate: 5, discountType: "PERCENT", discountValue: 10 }],
      taxType: "INTRA_STATE",
      roundOffTotal: true,
    });
    expect(money(totals.roundOff)).toBe("0.50");
    expect(money(totals.grandTotal)).toBe("17483.00");
  });

  it("keeps the paise when round-off is turned off", () => {
    const { totals } = calculateDocument({ lines, taxType: "INTRA_STATE", roundOffTotal: false });
    expect(money(totals.roundOff)).toBe("0.00");
    expect(money(totals.grandTotal)).toBe("18699.08");
  });

  it("returns zero totals for an empty document", () => {
    const { totals } = calculateDocument({ lines: [], taxType: "INTER_STATE", roundOffTotal: true });
    expect(money(totals.grandTotal)).toBe("0.00");
  });
});

describe("expectedGarmentRate", () => {
  const item = (values: Partial<Parameters<typeof expectedGarmentRate>[0]>) =>
    expectedGarmentRate({ hsnCode: "6109", unit: "PCS", gstRate: "5", rate: "185", ...values });

  it("is 5% up to ₹2,500 a piece and 18% above", () => {
    expect(item({})).toBeNull();
    expect(item({ rate: "2500" })).toBeNull();
    expect(item({ rate: "2500.01" })).toBe("18");
    expect(item({ gstRate: "18" })).toBe("5");
    expect(item({ gstRate: "18.00", rate: "2600" })).toBeNull();
  });

  it("counts a dozen as 12 pieces", () => {
    expect(item({ unit: "DOZ", rate: "30000" })).toBeNull();
    expect(item({ unit: "DOZ", rate: "30001" })).toBe("18");
  });

  it("says nothing when it can't be told", () => {
    expect(item({ rate: null, gstRate: "18" })).toBeNull();
    expect(item({ hsnCode: null, gstRate: "18" })).toBeNull();
    expect(item({ hsnCode: "6006", gstRate: "18" })).toBeNull();
    expect(item({ unit: "KGS", gstRate: "18" })).toBeNull();
  });
});

it("writes a GST rate without needless zeros", () => {
  expect(["5.00", "18", "0.00", "2.50"].map(gstRateText)).toEqual(["5", "18", "0", "2.5"]);
});
