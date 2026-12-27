import Link from "next/link";
import { redirect } from "next/navigation";
import { IndianRupee, Wallet } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { PaymentList } from "@/features/payments/components/payment-list";
import { newPaymentHref, PAYMENT_SHOWS, paymentsHref, readListView } from "@/features/payments/list-url";
import { listPayments, PAYMENT_PAGE_SIZE } from "@/features/payments/queries";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "payments.view")) return <NoAccess />;
  const t = await getTranslations();
  const view = readListView(await searchParams);
  const { q, show, page } = view;

  const { rows, total, received, pending } = await listPayments(db, { q, show }, todayIST(), page);
  const pageCount = Math.max(1, Math.ceil(total / PAYMENT_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(paymentsHref({ ...view, page: pageCount }));

  const chips: Chip[] = PAYMENT_SHOWS.map((key) => ({
    key,
    label: t(`payments.chips.${key}`),
    href: paymentsHref({ q, show: key }),
    active: show === key,
  }));
  const add = can(user.role, "payments.manage") && (
    <Link href={newPaymentHref()} className={buttonVariants()}>
      <IndianRupee aria-hidden />
      {t("payments.recordPayment")}
    </Link>
  );

  return (
    <>
      <PageHeader title={t("payments.title")} description={t("payments.description")} actions={add} />
      {total === 0 && !q && show === "all" ? (
        <EmptyState icon={Wallet} title={t("payments.empty")} text={t("payments.emptyText")} action={add} />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/payments"
            defaultValue={q}
            label={t("payments.searchLabel")}
            placeholder={t("payments.searchPlaceholder")}
            submitLabel={t("payments.search")}
            keep={{ show: show === "all" ? undefined : show }}
          />
          <FilterChips label={t("payments.filtersLabel")} chips={chips} />
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground" aria-live="polite">
            <span>{t("payments.count", { count: total })}</span>
            {!received.isZero() && (
              <span className="font-medium text-foreground tabular-nums">{t("payments.sum", { amount: formatMoney(received) })}</span>
            )}
            {!pending.isZero() && <span className="tabular-nums">{t("payments.pendingSum", { amount: formatMoney(pending) })}</span>}
          </p>
          {rows.length === 0 ? (
            <EmptyState icon={Wallet} title={q ? t("payments.emptySearch", { q }) : t("payments.emptyFiltered")} />
          ) : (
            <PaymentList rows={rows} view={view} />
          )}
          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => paymentsHref({ ...view, page: target })}
            labels={{
              previous: t("common.previous"),
              next: t("common.next"),
              pageOf: t("common.pageOf", { page: Math.min(page, pageCount), pages: pageCount }),
            }}
          />
        </div>
      )}
    </>
  );
}
