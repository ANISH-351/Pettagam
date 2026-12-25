import { getTranslations } from "next-intl/server";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatMoney } from "@/lib/money";
import { editItemHref, type ItemListView } from "../list-url";
import type { ItemListRow } from "../queries";

/** Cards on phones, a table from 768 px. Without `showRates` there is no rate column at all. */
export async function ItemList({
  rows,
  view,
  canEdit,
  showRates,
}: {
  rows: ItemListRow[];
  view: ItemListView;
  canEdit: boolean;
  showRates: boolean;
}) {
  const t = await getTranslations();

  const badges = (row: ItemListRow) => (
    <>
      {row.deleted && <StatusBadge tone="grey">{t("items.deletedBadge")}</StatusBadge>}
      {!row.hsnCode && <StatusBadge tone="amber">{t("items.noHsn")}</StatusBadge>}
    </>
  );
  const unit = (row: ItemListRow) => t(`units.${row.unit}`);
  const rate = (row: ItemListRow) =>
    row.defaultRate ? (
      <span className="tabular-nums">
        {t("items.perUnit", { amount: formatMoney(row.defaultRate), unit: unit(row) })}
      </span>
    ) : (
      <span className="text-muted-foreground">
        {t("items.perUnit", { amount: t("items.noRate"), unit: unit(row) })}
      </span>
    );

  const columns: Column<ItemListRow>[] = [
    {
      key: "name",
      header: t("items.name"),
      className: "whitespace-normal",
      cell: (row) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          {row.name}
          {badges(row)}
        </span>
      ),
    },
    {
      key: "description",
      header: t("items.descriptionField"),
      className: "max-w-64 whitespace-normal",
      cell: (row) => <span className="line-clamp-2 text-muted-foreground">{row.description}</span>,
    },
    { key: "category", header: t("items.category"), cell: (row) => row.category },
    { key: "hsn", header: t("items.hsnCode"), cell: (row) => <span className="tabular-nums">{row.hsnCode}</span> },
    { key: "gst", header: t("items.gstRate"), cell: (row) => t("items.gstOption", { rate: row.gstRate }) },
    showRates
      ? { key: "rate", header: t("items.defaultRate"), className: "text-right", cell: rate }
      : { key: "unit", header: t("items.unit"), cell: unit },
  ];

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={canEdit ? (row) => editItemHref(row.id, view) : undefined}
      caption={t("items.title")}
      columns={columns}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <p className="font-medium break-words">{row.name}</p>
          {(row.category || row.description) && (
            <p className="line-clamp-2 text-sm break-words text-muted-foreground">
              {[row.category, row.description].filter(Boolean).join(" · ")}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-medium">{showRates ? rate(row) : unit(row)}</span>
            <span className="text-muted-foreground">{t("items.gst", { rate: row.gstRate })}</span>
            {row.hsnCode && (
              <span className="text-muted-foreground tabular-nums">{t("items.hsn", { code: row.hsnCode })}</span>
            )}
            {badges(row)}
          </p>
        </div>
      )}
    />
  );
}
