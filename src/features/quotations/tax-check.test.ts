import { describe, expect, it } from "vitest";
import { documentTotals, type TaxRules } from "@/features/documents/lines";
import { taxIsCurrent } from "./tax-check";

const home: TaxRules = { taxType: "INTRA_STATE", withGst: true, roundOffTotal: true };
const saved = (rules: TaxRules, line: { rate?: string; gstRate?: string } = {}) => {
  const items = [{ qty: "10", rate: "185", gstRate: "5", ...line }];
  return { items, ...documentTotals(items, rules).totals };
};

describe("taxIsCurrent", () => {
  it("is fine as long as nothing changed", () => {
    expect(taxIsCurrent(saved(home), home)).toBe(true);
    expect(taxIsCurrent(saved(home), { ...home, roundOffTotal: false })).toBe(true); // rounding isn't tax
  });

  it("notices another state, and a GSTIN that came or went", () => {
    expect(taxIsCurrent(saved(home), { ...home, taxType: "INTER_STATE" })).toBe(false);
    expect(taxIsCurrent(saved(home), { ...home, withGst: false })).toBe(false);
    expect(taxIsCurrent(saved({ ...home, withGst: false }), home)).toBe(false);
  });

  it("without tax in it, nothing has to be checked", () => {
    expect(taxIsCurrent(saved(home, { gstRate: "0" }), { ...home, taxType: "INTER_STATE" })).toBe(true);
    expect(taxIsCurrent(saved(home, { rate: "0" }), { ...home, withGst: false })).toBe(true);
  });
});
