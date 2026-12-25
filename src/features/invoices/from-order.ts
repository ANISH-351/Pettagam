import type { DiscountType } from "@/generated/prisma/enums";
import { D, roundMoney, toDec, type Dec, type MoneyValue } from "@/lib/money";

// Billing an order in parts (plans/08-invoices.md, Q3 and defaults 1 and 2). The browser and the server
// use the same rules.

/** The browser's name for an invoice line that bills a line of the order. */
const PREFIX = "o-";
export const orderLineKey = (orderItemId: string) => `${PREFIX}${orderItemId}`;
export const orderItemOf = (key: string): string | null => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : null);

/** A line of the order as the invoice form knows it. `billed` leaves out the invoice that is open. */
export type Ordered = {
  qty: string;
  billed: string;
  rate: string;
  discountType: DiscountType | null;
  discountValue: string | null;
  /** Rupees of an "₹ off" discount that went to the other invoices. */
  billedDiscount: string;
};

type Quantities = Record<"qty" | "billed", MoneyValue>;

/** What isn't billed yet; more than ordered leaves nothing. */
export function openQty({ qty, billed }: Quantities): Dec {
  return D.max(toDec(qty).minus(toDec(billed)), 0);
}

/** How much more than ordered this quantity is; null when it fits. */
export function moreThanOrdered(line: Quantities, qty: MoneyValue): Dec | null {
  const over = toDec(qty).minus(openQty(line));
  return over.greaterThan(0) ? over : null;
}

/** "₹500 off this line" is shared by quantity; the last part takes what is left, so the parts add up. */
export function shareOfDiscount(line: Ordered, qty: MoneyValue): string {
  if (!line.discountType || line.discountValue === null) return "";
  if (line.discountType === "PERCENT") return line.discountValue;
  const whole = toDec(line.discountValue);
  const left = D.max(whole.minus(toDec(line.billedDiscount)), 0);
  const share = moreThanOrdered(line, qty) || openQty(line).equals(toDec(qty)) ? left : roundMoney(whole.times(toDec(qty)).dividedBy(toDec(line.qty)));
  return D.min(share, left).toFixed(2);
}

type Typed = { key: string; qty: string; discountType: DiscountType; discountValue: string };

const readable = (text: string) => {
  const cleaned = text.replace(/[,\s]/g, "");
  return /^\d{1,9}(\.\d*)?$/.test(cleaned) ? cleaned : "0";
};

/** After a change in the form: a rupee discount nobody touched follows the new quantity. */
export function followQuantity<L extends Typed>(before: readonly L[], after: L[], ordered: Readonly<Record<string, Ordered>>): L[] {
  return after.map((line) => {
    const from = ordered[line.key];
    const was = before.find((one) => one.key === line.key);
    if (!from || from.discountType !== "AMOUNT" || !was || was.qty === line.qty) return line;
    const untouched = line.discountType === "AMOUNT" && line.discountValue === shareOfDiscount(from, readable(was.qty));
    return untouched ? { ...line, discountValue: shareOfDiscount(from, readable(line.qty)) } : line;
  });
}

export type Billed = "none" | "part" | "all";

/** Is an order billed? A line without quantity doesn't exist, so "all" means nothing is left on any line. */
export function billedState(lines: readonly { qty: MoneyValue; invoicedQty: MoneyValue }[]): Billed {
  if (lines.every((line) => toDec(line.invoicedQty).isZero())) return "none";
  return lines.every((line) => toDec(line.invoicedQty).greaterThanOrEqualTo(toDec(line.qty))) ? "all" : "part";
}

/** What was billed when the form was opened. If it is something else on saving, a colleague made an invoice meanwhile. */
export const billedStamp = (lines: readonly { id: string; invoicedQty: MoneyValue }[]): string =>
  lines.map((line) => `${line.id}:${toDec(line.invoicedQty).toFixed(3)}`).sort().join(",");
