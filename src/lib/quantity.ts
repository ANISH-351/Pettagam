import type { Unit } from "@/generated/prisma/enums";
import { D, toDec, type Dec, type MoneyValue } from "./money";
import { isWholeUnit } from "./units";
import { err } from "./validation";

// Quantities have at most 3 decimals (the database column is Decimal(12,3)).

const MAX_QTY = "999999999.999";

const qtyFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

/** "1,20,000", "12.5": Indian grouping, no zeros behind the point. */
export function formatQty(value: MoneyValue): string {
  return qtyFormat.format(toDec(value).toFixed(3) as Intl.StringNumericLiteral);
}

/** A quantity typed by a person: the number, or what is wrong with it (an errors.* key). */
export function readQty(text: string, unit: Unit): { qty: Dec } | { problem: string } {
  const cleaned = text.replace(/[,\s]/g, "");
  if (cleaned === "") return { problem: err("required") };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { problem: err("invalidQty") };
  const qty = new D(cleaned);
  if (isWholeUnit(unit) && !qty.isInteger()) return { problem: err("wholeNumber") };
  if (qty.decimalPlaces() > 3) return { problem: err("qtyDecimals") };
  if (qty.isZero()) return { problem: err("moreThanZero") };
  if (qty.greaterThan(MAX_QTY)) return { problem: err("qtyTooLarge") };
  return { qty };
}
