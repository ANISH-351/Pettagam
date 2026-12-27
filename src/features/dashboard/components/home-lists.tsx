import Link from "next/link";
import { ChevronRight, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MoneyText } from "@/components/shared/text-formats";
import { ChequeNote } from "@/features/cheques/components/cheque-note";
import { chequeHref, chequesHref } from "@/features/cheques/list-url";
import { DueBadge } from "@/features/follow-ups/components/due-badge";
import { followUpHref, followUpsHref } from "@/features/follow-ups/list-url";
import { subjectOf } from "@/features/follow-ups/subject";
import { moneyHref } from "@/features/money/list-url";
import { OrderBadges } from "@/features/orders/components/order-badges";
import { orderHref, ordersHref } from "@/features/orders/list-url";
import { formatDate } from "@/lib/dates";
import type { HomeList } from "../cards";
import type { HomeData } from "../queries";

type Line = {
  key: string;
  href: string;
  title: React.ReactNode;
  /** At the right of the title. */
  amount?: React.ReactNode;
  text?: React.ReactNode;
  below?: React.ReactNode;
};

/** The short lists of Home: five lines at most, the most urgent first, and the way to the whole list. */
export async function HomeLists({ data, today, showPerson, children }: { data: HomeData; today: Date; showPerson: boolean; children?: React.ReactNode }) {
  const t = await getTranslations();
  const { home, glance, followUpRows, orderRows, cheques } = data;

  const lines = (list: HomeList): { href: string; none: string; lines: Line[] } => {
    switch (list) {
      case "overdue":
        return {
          href: moneyHref({ show: "overdue" }),
          none: t("home.none.overdue"),
          lines: (glance?.overdue ?? []).map((row) => ({
            key: row.id,
            href: `/customers/${row.id}?tab=invoices`,
            title: row.name,
            amount: <MoneyText value={row.overdue} className="text-red-700" />,
            text: row.city,
            below: <span className="text-sm font-medium text-red-700 tabular-nums">{t("payments.daysOverdue", { days: row.daysOverdue })}</span>,
          })),
        };
      case "followUps":
        return {
          href: followUpsHref(),
          none: t("home.none.followUps"),
          lines: (followUpRows ?? []).map((row) => ({
            key: row.id,
            href: followUpHref(row.id),
            title: subjectOf(row)?.name ?? "",
            text: <span className="line-clamp-2">{row.note}</span>,
            below: (
              <>
                <DueBadge followUp={row} today={today} />
                {showPerson && (
                  <span className="inline-flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
                    <UserRound className="size-3.5 shrink-0" aria-hidden />
                    <span className="min-w-0 wrap-anywhere">{row.assignedTo?.name ?? t("followUps.nobody")}</span>
                  </span>
                )}
              </>
            ),
          })),
        };
      case "orders":
        return {
          href: ordersHref(),
          none: t("home.none.orders"),
          lines: (orderRows ?? []).map((row) => ({
            key: row.id,
            href: orderHref(row.id),
            title: row.customer.name,
            amount: row.prices && <MoneyText value={row.prices.grandTotal} />,
            text: (
              <span className="flex flex-wrap gap-x-3">
                <span>{row.number}</span>
                {row.deliveryDate && <span className="whitespace-nowrap">{t("orders.deliverBy", { date: formatDate(row.deliveryDate) })}</span>}
              </span>
            ),
            below: <OrderBadges order={row} ratesToCheck={row.prices?.toCheck ?? false} today={today} />,
          })),
        };
      case "cheques":
        return {
          href: chequesHref(),
          none: t("cheques.emptyChips.week"),
          lines: (cheques?.rows ?? []).map((row) => ({
            key: row.id,
            href: chequeHref(row.paymentId, {}),
            title: row.customer.name,
            amount: <MoneyText value={row.amount} />,
            text: `${row.chequeNumber} · ${row.bankName}`,
            below: <ChequeNote cheque={row} today={today} className="text-sm" />,
          })),
        };
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {home.lists.map((list) => {
        const { href, none, lines: rows } = lines(list);
        const title = t(`home.lists.${list}`);
        return (
          <section key={list} className="grid min-w-0 gap-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 font-semibold wrap-anywhere">{title}</h2>
              <Link
                href={href}
                aria-label={t("home.seeAllOf", { list: title })}
                className="-mr-2 inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("home.seeAll")}
              </Link>
            </div>
            {rows.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">{none}</p>
            ) : (
              <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
                {rows.map((line) => (
                  <li key={line.key}>
                    <Link href={line.href} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="min-w-0 font-medium wrap-anywhere">{line.title}</span>
                          {line.amount && <span className="font-medium">{line.amount}</span>}
                        </span>
                        {line.text && <span className="text-sm wrap-anywhere text-muted-foreground tabular-nums">{line.text}</span>}
                        {line.below && <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">{line.below}</span>}
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {children}
    </div>
  );
}
