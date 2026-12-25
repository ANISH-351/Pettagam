import Decimal from "decimal.js";

/**
 * Money maths uses decimal.js, never JS floats (0.1 + 0.2 !== 0.3).
 * `D` is our own configured copy, so Prisma's bundled copy is never affected.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = InstanceType<typeof D>;

/** Anything that can become money: a number, a string, or a Decimal (ours or Prisma's). */
export type MoneyValue = Decimal.Value | { toString(): string };

export function toDec(value: MoneyValue | null | undefined): Dec {
  if (value === null || value === undefined || value === "") return new D(0);
  if (typeof value === "number" || typeof value === "string") return new D(value);
  return new D(value.toString());
}

/** Rounds to paise (2 decimals), half up. */
export function roundMoney(value: MoneyValue): Dec {
  return toDec(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

const rupeeFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const amountFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,23,456.00 (Indian grouping). The exact decimal string is formatted, so no float rounding. */
export function formatMoney(value: MoneyValue | null | undefined): string {
  const fixed = roundMoney(toDec(value)).toFixed(2) as Intl.StringNumericLiteral;
  return rupeeFormat.format(fixed);
}

/** 1,23,456.00 without the ₹ sign. */
export function formatAmount(value: MoneyValue | null | undefined): string {
  const fixed = roundMoney(toDec(value)).toFixed(2) as Intl.StringNumericLiteral;
  return amountFormat.format(fixed);
}

/**
 * Reads an amount typed by a person: "1,23,456.50", "₹ 500", "500.5".
 * Returns null for anything that isn't a plain non-negative amount with at most 2 decimals.
 */
export function parseAmount(input: string): Dec | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return new D(cleaned);
}
