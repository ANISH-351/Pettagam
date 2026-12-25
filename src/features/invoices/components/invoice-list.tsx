import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { formatDate } from "@/lib/dates";
import { formatMoney, toDec } from "@/lib/money";
import { cn } from "@/lib/utils";
import { invoiceHref, type InvoiceListView } from "../list-url";
import type { InvoiceListRow } from "../queries";
import { daysOverdue } from "../status";
import { InvoiceBadge } from "./invoice-badge";

/** Cards on phones, a table from 768 px. On a customer's page (`ofCustomer`) the name isn't repeated. */
export async function InvoiceList({
  rows,
  today,
  view,
  ofCustomer = false,
}: {
  rows: InvoiceListRow[];
  today: Date;
  view?: InvoiceListView;
  ofCustomer?: boolean;
}) {
  const t = await getTranslations("invoices");

  const customer = (row: InvoiceListRow) => (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {row.customer.name}
      {row.customer.deletedAt && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
    </span>
  );
  /** Something is paid and something isn't: then both amounts are worth showing. */
  const isPart = (row: InvoiceListRow) =>
    row.status !== "CANCELLED" && !toDec(row.balanceDue).isZero() && !toDec(row.balanceDue).equals(toDec(row.grandTotal));
  const total = (row: InvoiceListRow) => (
    <MoneyText value={row.grandTotal} className={cn("font-medium", row.status === "CANCELLED" && "text-muted-foreground line-through")} />
  );
  const late = (row: InvoiceListRow) => daysOverdue(row, today) > 0 && "font-medium text-red-700";

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => invoiceHref(row.id, { list: view })}
      caption={t("title")}
      columns={[
        { key: "number", header: t("number"), cell: (row) => <span className="whitespace-nowrap">{row.number}</span> },
        ...(ofCustomer ? [] : [{ key: "customer", header: t("customer"), className: "whitespace-normal", cell: customer }]),
        { key: "date", header: t("invoiceDate"), cell: (row) => <DateText value={row.invoiceDate} /> },
        {
          key: "due",
          header: t("dueDate"),
          cell: (row) => (row.status === "CANCELLED" ? null : <DateText value={row.dueDate} className={cn(late(row))} />),
        },
        { key: "amount", header: t("amount"), className: "text-right", cell: total },
        {
          key: "left",
          header: t("left"),
          className: "text-right",
          cell: (row) => (row.status === "CANCELLED" ? null : <MoneyText value={row.balanceDue} />),
        },
        { key: "status", header: t("status"), className: "whitespace-normal", cell: (row) => <InvoiceBadge invoice={row} today={today} /> },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium wrap-anywhere">{ofCustomer ? row.number : customer(row)}</p>
            <span className="shrink-0">{total(row)}</span>
          </div>
          <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
            <span className="flex flex-wrap gap-x-2">
              {!ofCustomer && <span>{row.number}</span>}
              {row.status !== "CANCELLED" && !toDec(row.balanceDue).isZero() && (
                <span className={cn("tabular-nums", late(row))}>{t("dueBy", { date: formatDate(row.dueDate) })}</span>
              )}
            </span>
            {isPart(row) && <span className="tabular-nums">{t("leftAmount", { amount: formatMoney(row.balanceDue) })}</span>}
          </p>
          <div className="mt-0.5">
            <InvoiceBadge invoice={row} today={today} />
          </div>
        </div>
      )}
    />
  );
}
