import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { orderHref, type OrderListView } from "../list-url";
import type { OrderListRow } from "../queries";
import { daysLate } from "../status";
import { OrderBadges } from "./order-badges";

/**
 * Cards on phones, a table from 768 px. For the Supervisor (`prices` = false) there is no amount, and the
 * customer's city stands with the name. On a customer's page (`ofCustomer`) the name isn't repeated.
 */
export async function OrderList({
  rows,
  today,
  prices,
  view,
  ofCustomer = false,
}: {
  rows: OrderListRow[];
  today: Date;
  prices: boolean;
  view?: OrderListView;
  ofCustomer?: boolean;
}) {
  const t = await getTranslations("orders");

  const customer = (row: OrderListRow) => (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {row.customer.name}
      {!prices && row.customer.city && <span className="font-normal text-muted-foreground">{row.customer.city}</span>}
      {row.customer.deletedAt && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
    </span>
  );
  const badges = (row: OrderListRow) => <OrderBadges order={row} ratesToCheck={row.prices?.toCheck ?? false} today={today} />;
  const isLate = (row: OrderListRow) => daysLate(row, today) > 0;

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => orderHref(row.id, { list: view })}
      caption={t("title")}
      columns={[
        { key: "number", header: t("number"), cell: (row) => <span className="whitespace-nowrap">{row.number}</span> },
        ...(ofCustomer ? [] : [{ key: "customer", header: t("customer"), className: "whitespace-normal", cell: customer }]),
        {
          key: "deliveryDate",
          header: t("deliveryDate"),
          cell: (row) =>
            row.deliveryDate && <DateText value={row.deliveryDate} className={cn(isLate(row) && "font-medium text-red-700")} />,
        },
        ...(prices
          ? [
              {
                key: "amount",
                header: t("amount"),
                className: "text-right",
                cell: (row: OrderListRow) => <MoneyText value={row.prices?.grandTotal} className="font-medium" />,
              },
            ]
          : []),
        { key: "status", header: t("status"), className: "whitespace-normal", cell: badges },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium">{ofCustomer ? row.number : customer(row)}</p>
            {row.prices && <MoneyText value={row.prices.grandTotal} className="shrink-0 font-medium" />}
          </div>
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
            {!ofCustomer && <span>{row.number}</span>}
            {row.deliveryDate && row.status !== "CANCELLED" && (
              <span className={cn("tabular-nums", isLate(row) && "font-medium text-red-700")}>
                {t("deliverBy", { date: formatDate(row.deliveryDate) })}
              </span>
            )}
          </p>
          <div className="mt-0.5">{badges(row)}</div>
        </div>
      )}
    />
  );
}
