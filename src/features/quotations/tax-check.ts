import { documentTotals, type TaxRules } from "@/features/documents/lines";
import type { LineInput } from "@/lib/gst";
import { toDec, type MoneyValue } from "@/lib/money";

/**
 * Is a saved draft still taxed the right way? Not when the customer's state or the company's GSTIN
 * changed since: then the totals have to be looked at and saved again before it is sent.
 */
export function taxIsCurrent(
  version: { items: LineInput[] } & Record<"cgstTotal" | "sgstTotal" | "igstTotal", MoneyValue>,
  rules: TaxRules,
): boolean {
  const { totals } = documentTotals(version.items, rules);
  return (["cgstTotal", "sgstTotal", "igstTotal"] as const).every((key) => totals[key].equals(toDec(version[key])));
}
