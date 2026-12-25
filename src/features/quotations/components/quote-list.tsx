import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { formatDate } from "@/lib/dates";
import { quoteHref, type QuoteListView } from "../list-url";
import type { QuoteListRow } from "../queries";
import { quotationState } from "../status";
import { QuoteBadge } from "./quote-badge";

/**
 * Cards on phones, a table from 768 px. On the page of a customer or an enquiry (`ofSubject`) the
 * customer's name isn't repeated.
 */
export async function QuoteList({
  rows,
  today,
  view,
  ofSubject = false,
}: {
  rows: QuoteListRow[];
  today: Date;
  view?: QuoteListView;
  ofSubject?: boolean;
}) {
  const t = await getTranslations("quotations");

  const number = (row: QuoteListRow) => (
    <span className="whitespace-nowrap">
      {row.number}
      {row.currentRevision > 1 && (
        <span className="text-muted-foreground"> · {t("version", { version: row.currentRevision })}</span>
      )}
    </span>
  );
  const customer = (row: QuoteListRow) => (
    <span className="inline-flex flex-wrap items-center gap-2 wrap-anywhere">
      {row.customer.name}
      {row.customer.deletedAt && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
    </span>
  );
  /** Only while the buyer has it: the last day of a draft or a closed one says nothing. */
  const validity = (row: QuoteListRow, state: string) => {
    if (!row.validUntil || (state !== "SENT" && state !== "EXPIRED")) return null;
    return <DateText value={row.validUntil} />;
  };

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => quoteHref(row.id, { list: view })}
      caption={t("title")}
      columns={[
        { key: "number", header: t("number"), cell: number },
        ...(ofSubject ? [] : [{ key: "customer", header: t("customer"), className: "whitespace-normal", cell: customer }]),
        { key: "date", header: t("date"), cell: (row) => <DateText value={row.quoteDate} /> },
        { key: "validUntil", header: t("validUntil"), cell: (row) => validity(row, quotationState(row, today)) },
        {
          key: "amount",
          header: t("amount"),
          className: "text-right",
          cell: (row) => <MoneyText value={row.grandTotal} className="font-medium" />,
        },
        { key: "status", header: t("status"), cell: (row) => <QuoteBadge state={quotationState(row, today)} /> },
      ]}
      card={(row) => {
        const state = quotationState(row, today);
        return (
          <div className="grid grid-cols-1 gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 font-medium">{ofSubject ? number(row) : customer(row)}</p>
              <MoneyText value={row.grandTotal} className="shrink-0 font-medium" />
            </div>
            <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
              {!ofSubject && <>{number(row)} · </>}
              <DateText value={row.quoteDate} />
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              <QuoteBadge state={state} />
              {row.validUntil && state === "SENT" && t("validTo", { date: formatDate(row.validUntil) })}
              {row.validUntil && state === "EXPIRED" && t("wasValidTo", { date: formatDate(row.validUntil) })}
            </p>
          </div>
        );
      }}
    />
  );
}
