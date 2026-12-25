import Decimal from "decimal.js";
import { D, type Dec, type MoneyValue, roundMoney, toDec } from "./money";
import { stateCodeFromGstin } from "./gstin";

/**
 * GST rates offered in pickers. Since 22-09-2025 ("GST 2.0") the slabs are 0, 5, 18 and 40.
 * Rates are stored as numbers, so another rate can be added here later without a DB change.
 */
export const GST_RATES = ["0", "5", "18", "40"] as const;

/** "5.00" or a Decimal → "5", as it is written before a % sign. */
export const gstRateText = (rate: MoneyValue): string => toDec(rate).toString();

/** Slabs that ended on 22-09-2025. Old lists still have them; what replaced them depends on the goods. */
export const OLD_GST_RATES = ["12", "28"] as const;

/** Up to this price a piece, garments are 5%; above it 18%. */
export const GARMENT_LIMIT = 2500;

/**
 * Garments (HSN 61 and 62) are taxed by their price a piece. Returns the GST rate that fits, or null
 * when the given one already does, or when it can't be told (no price, or sold by weight). Only for a
 * hint: the price on a bill can differ, and the owner decides.
 */
export function expectedGarmentRate(item: {
  hsnCode: string | null;
  unit: string;
  gstRate: MoneyValue;
  rate: MoneyValue | null;
}): "5" | "18" | null {
  if (item.rate === null || !/^6[12]/.test(item.hsnCode ?? "")) return null;
  const pieces = item.unit === "PCS" ? 1 : item.unit === "DOZ" ? 12 : null;
  if (!pieces) return null;
  const expected = toDec(item.rate).dividedBy(pieces).greaterThan(GARMENT_LIMIT) ? "18" : "5";
  return toDec(item.gstRate).equals(expected) ? null : expected;
}

export type TaxType = "INTRA_STATE" | "INTER_STATE";
export type DiscountType = "PERCENT" | "AMOUNT";

/**
 * Place of supply = the customer's state: from their GSTIN, else their state field,
 * else the company's own state (a customer without GSTIN or state is treated as same-state).
 */
export function placeOfSupply(input: {
  customerGstin?: string | null;
  customerStateCode?: string | null;
  companyStateCode: string;
}): string {
  return (
    (input.customerGstin ? stateCodeFromGstin(input.customerGstin) : null) ??
    input.customerStateCode ??
    input.companyStateCode
  );
}

/** Same state → CGST + SGST; another state → IGST. */
export function taxTypeFor(companyStateCode: string, placeOfSupplyCode: string): TaxType {
  return companyStateCode === placeOfSupplyCode ? "INTRA_STATE" : "INTER_STATE";
}

export type LineInput = {
  qty: MoneyValue;
  rate: MoneyValue;
  gstRate: MoneyValue;
  discountType?: DiscountType | null;
  discountValue?: MoneyValue | null;
};

export type LineResult = {
  grossAmount: Dec; // qty × rate
  discountAmount: Dec;
  taxableAmount: Dec;
  cgstAmount: Dec;
  sgstAmount: Dec;
  igstAmount: Dec;
  lineTotal: Dec;
};

export type DocumentTotals = {
  subTotal: Dec; // sum of qty × rate, before discounts
  discountTotal: Dec;
  taxableTotal: Dec;
  cgstTotal: Dec;
  sgstTotal: Dec;
  igstTotal: Dec;
  roundOff: Dec; // what was added or taken off to reach a whole rupee
  grandTotal: Dec;
};

const ZERO = new D(0);

/**
 * One line: tax is worked out per line and rounded to the paisa.
 * CGST and SGST are each half the rate on the taxable amount, rounded separately, so they are always equal.
 */
export function calculateLine(line: LineInput, taxType: TaxType): LineResult {
  const qty = toDec(line.qty);
  const rate = toDec(line.rate);
  const gstRate = toDec(line.gstRate);
  const grossAmount = roundMoney(qty.times(rate));

  let discountAmount = ZERO;
  const discountValue = toDec(line.discountValue);
  if (line.discountType === "PERCENT" && discountValue.gt(0)) {
    discountAmount = roundMoney(grossAmount.times(Decimal.min(discountValue, 100)).dividedBy(100));
  } else if (line.discountType === "AMOUNT" && discountValue.gt(0)) {
    discountAmount = roundMoney(Decimal.min(discountValue, grossAmount));
  }

  const taxableAmount = grossAmount.minus(discountAmount);
  let cgstAmount = ZERO;
  let sgstAmount = ZERO;
  let igstAmount = ZERO;
  if (taxType === "INTRA_STATE") {
    cgstAmount = roundMoney(taxableAmount.times(gstRate).dividedBy(200));
    sgstAmount = cgstAmount;
  } else {
    igstAmount = roundMoney(taxableAmount.times(gstRate).dividedBy(100));
  }

  return {
    grossAmount,
    discountAmount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    lineTotal: taxableAmount.plus(cgstAmount).plus(sgstAmount).plus(igstAmount),
  };
}

/**
 * The whole document. The browser uses this for live totals; the server runs it again before
 * saving and never trusts totals sent by the browser.
 */
export function calculateDocument(input: {
  lines: LineInput[];
  taxType: TaxType;
  roundOffTotal: boolean;
}): { lines: LineResult[]; totals: DocumentTotals } {
  const lines = input.lines.map((line) => calculateLine(line, input.taxType));
  const sum = (pick: (line: LineResult) => Dec) =>
    lines.reduce((total, line) => total.plus(pick(line)), new D(0));

  const subTotal = sum((l) => l.grossAmount);
  const discountTotal = sum((l) => l.discountAmount);
  const taxableTotal = sum((l) => l.taxableAmount);
  const cgstTotal = sum((l) => l.cgstAmount);
  const sgstTotal = sum((l) => l.sgstAmount);
  const igstTotal = sum((l) => l.igstAmount);
  const exactTotal = taxableTotal.plus(cgstTotal).plus(sgstTotal).plus(igstTotal);
  const grandTotal = input.roundOffTotal
    ? exactTotal.toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    : exactTotal;

  return {
    lines,
    totals: {
      subTotal,
      discountTotal,
      taxableTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      roundOff: grandTotal.minus(exactTotal),
      grandTotal,
    },
  };
}
