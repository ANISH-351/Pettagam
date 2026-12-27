import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { ChequeList } from "@/features/cheques/components/cheque-list";
import { CHEQUE_SHOWS, chequesHref, readListView } from "@/features/cheques/list-url";
import { CHEQUE_PAGE_SIZE, listCheques } from "@/features/cheques/queries";
import { newPaymentHref } from "@/features/payments/list-url";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function ChequesPage({ searchParams }: PageProps<"/cheques">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "cheques.manage")) return <NoAccess />;
  const t = await getTranslations();
  const view = readListView(await searchParams);
  const { q, show, page } = view;
  const today = todayIST();

  const { rows, total, sum } = await listCheques(db, { q, show }, today, page);
  const pageCount = Math.max(1, Math.ceil(total / CHEQUE_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(chequesHref({ ...view, page: pageCount }));

  const chips: Chip[] = CHEQUE_SHOWS.map((key) => ({
    key,
    label: t(`cheques.chips.${key}`),
    href: chequesHref({ q, show: key }),
    active: show === key,
  }));
  const add = (
    <Link href={newPaymentHref({ by: "cheque" })} className={buttonVariants()}>
      <Banknote aria-hidden />
      {t("cheques.recordOne")}
    </Link>
  );
  const nothingYet = total === 0 && !q && (await db.cheque.count()) === 0;

  return (
    <>
      <PageHeader title={t("cheques.title")} description={t("cheques.description")} actions={add} />
      {nothingYet ? (
        <EmptyState icon={Banknote} title={t("cheques.empty")} text={t("cheques.emptyText")} action={add} />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/cheques"
            defaultValue={q}
            label={t("cheques.searchLabel")}
            placeholder={t("cheques.searchPlaceholder")}
            submitLabel={t("cheques.search")}
          />
          <FilterChips label={t("cheques.filtersLabel")} chips={chips} />
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground" aria-live="polite">
            <span>{t("cheques.count", { count: total })}</span>
            {!sum.isZero() && <span className="font-medium text-foreground tabular-nums">{formatMoney(sum)}</span>}
          </p>
          {rows.length === 0 ? (
            <EmptyState icon={Banknote} title={q ? t("cheques.emptySearch", { q }) : t(`cheques.emptyChips.${show}`)} />
          ) : (
            <ChequeList rows={rows} view={view} today={today} />
          )}
          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => chequesHref({ ...view, page: target })}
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
