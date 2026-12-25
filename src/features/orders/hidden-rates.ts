import type { DiscountType } from "@/generated/prisma/enums";
import type { LineValues } from "@/features/documents/lines";
import { gstRateText } from "@/lib/gst";
import { parseAmount, toDec, type MoneyValue } from "@/lib/money";

// The Supervisor writes orders without seeing a price (plans/07-orders.md, Q1 and default 10). Their form
// sends none, and whatever it would send is ignored: the server puts the rates in here.

type Discount = { discountType: DiscountType | null; discountValue: MoneyValue | null };

/** A line the order has already. */
export type SavedRate = Discount & { itemId: string; qty: MoneyValue; rate: MoneyValue; gstRate: MoneyValue };

/** The browser's name for the line at `index` of a saved order; see start.ts. */
export const savedKey = (index: number) => `s${index + 1}`;

/**
 * Lines that were there keep their rate. New ones get the rate from the Items list, without one the last
 * rate of this customer, and without that ₹0.00. `toCheck`: the owner has to look at the rates.
 */
export function putInRates(
  values: LineValues[],
  saved: readonly SavedRate[],
  items: ReadonlyMap<string, { defaultRate: MoneyValue | null; gstRate: MoneyValue }>,
  last: Readonly<Record<string, Discount & { rate: MoneyValue }>>,
): { values: LineValues[]; toCheck: boolean } {
  const byKey = new Map(saved.map((line, index) => [savedKey(index), line]));
  let toCheck = false;

  const discountOf = ({ discountType, discountValue }: Discount) => ({
    discountType: discountType ?? ("PERCENT" as const),
    discountValue: discountType && discountValue !== null ? toDec(discountValue).toFixed(2) : "",
  });

  const filled = values.map((value): LineValues => {
    const was = byKey.get(value.key);
    if (was && was.itemId === value.itemId) {
      const discount = discountOf(was);
      if (was.discountType === "AMOUNT") {
        // "₹500 off this line" was agreed for the old quantity.
        const qty = parseAmountOrZero(value.qty);
        if (!qty.equals(toDec(was.qty))) toCheck = true;
        const gross = qty.times(toDec(was.rate));
        if (gross.lessThan(toDec(was.discountValue))) discount.discountValue = gross.toFixed(2);
      }
      return { ...value, rate: toDec(was.rate).toFixed(2), ...discount, gstRate: gstRateText(was.gstRate) };
    }
    toCheck = true;
    const item = items.get(value.itemId);
    const fromList = item?.defaultRate ?? null;
    const given = fromList === null ? last[value.itemId] : undefined;
    return {
      ...value,
      rate: toDec(fromList ?? given?.rate).toFixed(2),
      ...discountOf(given ?? { discountType: null, discountValue: null }),
      gstRate: item ? gstRateText(item.gstRate) : value.gstRate,
    };
  });
  return { values: filled, toCheck };
}

/** Quantities may have three decimals; anything unreadable is refused later, by the line check. */
function parseAmountOrZero(text: string) {
  const cleaned = text.replace(/[,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(cleaned) ? toDec(cleaned) : (parseAmount(cleaned) ?? toDec(0));
}
