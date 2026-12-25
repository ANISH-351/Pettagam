import { MoneyText } from "@/components/shared/text-formats";
import type { TaxType } from "@/lib/gst";
import { toDec, type MoneyValue } from "@/lib/money";
import { cn } from "@/lib/utils";

export type TotalAmounts = Record<
  "subTotal" | "discountTotal" | "taxableTotal" | "cgstTotal" | "sgstTotal" | "igstTotal" | "roundOff" | "grandTotal",
  MoneyValue
>;
export type TotalLabel = "subTotal" | "discountTotal" | "taxableTotal" | "cgst" | "sgst" | "igst" | "roundOff" | "total";
type TotalRow = { key: Exclude<TotalLabel, "total">; value: MoneyValue; minus?: boolean };

/** The rows above the total itself; those that say nothing (no discount, no round-off) are left out. */
export function totalRows(totals: TotalAmounts, { taxType, withGst }: { taxType: TaxType; withGst: boolean }): TotalRow[] {
  const rows: TotalRow[] = [];
  const hasDiscount = !toDec(totals.discountTotal).isZero();
  if (hasDiscount) {
    rows.push({ key: "subTotal", value: totals.subTotal }, { key: "discountTotal", value: totals.discountTotal, minus: true });
  }
  if (withGst || hasDiscount) rows.push({ key: "taxableTotal", value: totals.taxableTotal });
  if (withGst && taxType === "INTRA_STATE") {
    rows.push({ key: "cgst", value: totals.cgstTotal }, { key: "sgst", value: totals.sgstTotal });
  }
  if (withGst && taxType === "INTER_STATE") rows.push({ key: "igst", value: totals.igstTotal });
  if (!toDec(totals.roundOff).isZero()) rows.push({ key: "roundOff", value: totals.roundOff });
  return rows;
}

/** `t` gives the labels in the reader's language: the screen's, or that of the document. */
export function TotalsList({
  totals,
  tax,
  t,
  className,
}: {
  totals: TotalAmounts;
  tax: { taxType: TaxType; withGst: boolean };
  t: (key: TotalLabel) => string;
  className?: string;
}) {
  const rows = totalRows(totals, tax);
  return (
    <dl className={cn("grid gap-1.5", className)}>
      {rows.map((row) => (
        <div key={row.key} className="flex justify-between gap-4 text-sm">
          <dt className="text-muted-foreground">{t(row.key)}</dt>
          <dd>
            {row.minus && "− "}
            <MoneyText value={row.value} />
          </dd>
        </div>
      ))}
      <div className={cn("flex items-baseline justify-between gap-4", rows.length > 0 && "border-t pt-2.5")}>
        <dt className="font-semibold">{t("total")}</dt>
        <dd className="text-xl font-semibold">
          <MoneyText value={totals.grandTotal} />
        </dd>
      </div>
    </dl>
  );
}
