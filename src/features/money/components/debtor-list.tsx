import Link from "next/link";
import { IndianRupee } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyText } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { newPaymentHref } from "@/features/payments/list-url";
import { daysBetween, formatDate, toBusinessDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { DebtorRow } from "../queries";
import { RemindButton } from "./remind-panel";

/** One line per customer: what they owe, since when, and the two things to do about it. */
export async function DebtorList({ rows, today, canManage }: { rows: DebtorRow[]; today: Date; canManage: boolean }) {
  const t = await getTranslations("money");

  const name = (row: DebtorRow) => (
    <span className="grid justify-items-start gap-y-0.5 wrap-anywhere">
      {row.name}
      {row.city && <span className="text-sm font-normal text-muted-foreground">{row.city}</span>}
      {row.deleted && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
    </span>
  );
  const late = (row: DebtorRow) =>
    row.overdue.isZero() ? (
      <span className="text-muted-foreground">{t("dueBy", { date: formatDate(row.dueDate) })}</span>
    ) : (
      <span className="font-medium text-red-700">{t("overdueSince", { amount: formatMoney(row.overdue), days: row.daysOverdue })}</span>
    );
  const paid = (row: DebtorRow) =>
    row.lastPayment ? t("paidLast", { amount: formatMoney(row.lastPayment.amount), date: formatDate(row.lastPayment.date) }) : t("neverPaid");
  const reminded = (row: DebtorRow) => row.remindedAt && t("remindedAgo", { days: daysBetween(toBusinessDate(row.remindedAt), today) });
  const advance = (row: DebtorRow) => !row.advance.isZero() && t("advanceWithYou", { amount: formatMoney(row.advance) });
  const buttons = (row: DebtorRow, className?: string) =>
    canManage &&
    !row.deleted && (
      <>
        <RemindButton customer={row} className={className} />
        <Link
          href={newPaymentHref({ customer: row.id })}
          aria-label={t("recordName", { name: row.name })}
          className={buttonVariants({ variant: "outline", className })}
        >
          <IndianRupee aria-hidden />
          {t("record")}
        </Link>
      </>
    );

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => `/customers/${row.id}?tab=invoices`}
      caption={t("title")}
      columns={[
        { key: "name", header: t("customer"), className: "whitespace-normal", cell: name },
        {
          key: "total",
          header: t("owes"),
          className: "text-right",
          cell: (row) => (
            <span className="grid justify-items-end">
              <MoneyText value={row.total} className="font-medium" />
              <span className="text-sm text-muted-foreground">{t("bills", { count: row.bills })}</span>
            </span>
          ),
        },
        {
          key: "late",
          header: t("overdue"),
          className: "tabular-nums",
          cell: (row) =>
            row.overdue.isZero() ? (
              <span className="block max-w-36 text-sm whitespace-normal">{late(row)}</span>
            ) : (
              <span className="grid text-red-700">
                <MoneyText value={row.overdue} className="font-medium" />
                <span className="text-sm">{t("days", { count: row.daysOverdue })}</span>
              </span>
            ),
        },
        {
          key: "last",
          header: t("lastTime"),
          className: "tabular-nums",
          cell: (row) => (
            <span className="grid text-sm text-muted-foreground">
              {row.lastPayment ? (
                <>
                  <MoneyText value={row.lastPayment.amount} className="text-foreground" />
                  <span>{formatDate(row.lastPayment.date)}</span>
                </>
              ) : (
                <span>{t("neverPaid")}</span>
              )}
              {reminded(row) && <span>{reminded(row)}</span>}
              {advance(row) && <span>{advance(row)}</span>}
            </span>
          ),
        },
        {
          key: "actions",
          header: <span className="sr-only">{t("actions")}</span>,
          className: "text-right whitespace-normal",
          cell: (row) => <span className="inline-flex flex-wrap justify-end gap-2">{buttons(row)}</span>,
        },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium">{name(row)}</p>
            <MoneyText value={row.total} className="shrink-0 font-semibold" />
          </div>
          <p className="text-sm tabular-nums">{late(row)}</p>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
            <span>{paid(row)}</span>
            {reminded(row) && <span>{reminded(row)}</span>}
            {advance(row) && <span>{advance(row)}</span>}
          </p>
        </div>
      )}
      cardFooter={(row) => <span className="grid w-full grid-cols-2 gap-2 px-2 pt-1 pb-1 empty:hidden">{buttons(row, "w-full")}</span>}
    />
  );
}
