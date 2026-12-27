import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { ChequeBadge } from "@/features/cheques/components/cheque-badge";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { counts } from "../advance";
import { paymentHref, type PaymentListView } from "../list-url";
import type { PaymentRow } from "../queries";

/** More bills than this are counted, not listed. */
const BILLS_SHOWN = 3;

/** Cards on phones, a table from 768 px. On a customer's page (`ofCustomer`) the name isn't repeated. */
export async function PaymentList({
  rows,
  view,
  ofCustomer = false,
}: {
  rows: PaymentRow[];
  view?: PaymentListView;
  ofCustomer?: boolean;
}) {
  const [t, tc] = await Promise.all([getTranslations("payments"), getTranslations("cheques")]);

  const customer = (row: PaymentRow) => (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {row.customer.name}
      {row.customer.deletedAt && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
    </span>
  );
  const amount = (row: PaymentRow) => (
    <MoneyText value={row.amount} className={cn("font-medium", !counts(row) && "text-muted-foreground line-through")} />
  );
  /** "INV-2627-0002, INV-2627-0009", or "Advance for SO-2627-0004". */
  const bills = (row: PaymentRow) => {
    if (!counts(row)) return null;
    const numbers = row.allocations.map(({ invoice }) => invoice.number);
    if (numbers.length > BILLS_SHOWN) return t("billCount", { count: numbers.length });
    if (numbers.length > 0) {
      return numbers.map((number, index) => (
        <span key={number} className="whitespace-nowrap">
          {number}
          {index < numbers.length - 1 && ", "}
        </span>
      ));
    }
    return row.order ? t("advanceForOrder", { number: row.order.number }) : t("advance");
  };
  /** A cheque counts from this day on, not from the day we got it. */
  const cleared = (row: PaymentRow) =>
    row.cheque && row.clearedOn && row.clearedOn > row.paymentDate ? (
      <span className="text-sm text-muted-foreground tabular-nums">{tc("clearedOn", { date: formatDate(row.clearedOn) })}</span>
    ) : null;
  const badges = (row: PaymentRow, className?: string) => (
    <span className={cn("flex flex-wrap gap-1.5 empty:hidden", className)}>
      {row.cheque
        ? row.status !== "CLEARED" && <ChequeBadge status={row.cheque.status} payment={row.status} />
        : !counts(row) && <StatusBadge tone="grey">{t(`states.${row.status}`)}</StatusBadge>}
      {counts(row) && !row.discountAmount.isZero() && (
        <StatusBadge tone="amber">{t("discountBadge", { amount: formatMoney(row.discountAmount) })}</StatusBadge>
      )}
      {counts(row) && !row.tdsAmount.isZero() && <StatusBadge tone="blue">{t("tdsBadge", { amount: formatMoney(row.tdsAmount) })}</StatusBadge>}
      {counts(row) && !row.unallocated.isZero() && row.allocations.length > 0 && (
        <StatusBadge tone="blue">{t("advanceLeftBadge", { amount: formatMoney(row.unallocated) })}</StatusBadge>
      )}
    </span>
  );

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => paymentHref(row.id, { list: view })}
      caption={t("title")}
      columns={[
        { key: "number", header: t("number"), cell: (row) => <span className="whitespace-nowrap">{row.number}</span> },
        ...(ofCustomer ? [] : [{ key: "customer", header: t("customer"), className: "whitespace-normal", cell: customer }]),
        { key: "date", header: t("date"), cell: (row) => <DateText value={row.paymentDate} /> },
        {
          key: "mode",
          header: t("modeShort"),
          cell: (row) => (
            <span className="grid">
              {t(`modes.${row.mode}`)}
              {(row.reference ?? row.cheque) && (
                <span className="max-w-40 truncate text-sm text-muted-foreground tabular-nums">{row.reference ?? row.cheque?.chequeNumber}</span>
              )}
              {cleared(row)}
            </span>
          ),
        },
        { key: "bills", header: t("usedFor"), className: "whitespace-normal", cell: (row) => <span className="text-muted-foreground">{bills(row)}</span> },
        {
          key: "amount",
          header: t("amountShort"),
          className: "text-right",
          cell: (row) => (
            <span className="grid justify-items-end gap-1">
              {amount(row)}
              {badges(row, "justify-end")}
            </span>
          ),
        },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium wrap-anywhere">{ofCustomer ? row.number : customer(row)}</p>
            <span className="shrink-0">{amount(row)}</span>
          </div>
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
            {!ofCustomer && <span>{row.number}</span>}
            <DateText value={row.paymentDate} />
            <span className="tabular-nums">
              {t(`modes.${row.mode}`)} {row.cheque?.chequeNumber}
            </span>
            {cleared(row)}
          </p>
          {bills(row) && <p className="text-sm wrap-anywhere text-muted-foreground">{bills(row)}</p>}
          {badges(row)}
        </div>
      )}
    />
  );
}
