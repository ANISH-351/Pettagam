import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePlus2, FileText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { QuoteList } from "@/features/quotations/components/quote-list";
import { QuoteTabs } from "@/features/quotations/components/quote-tabs";
import { LIST_SHOWS, newQuoteHref, quotesHref, readListView } from "@/features/quotations/list-url";
import { listQuotations, QUOTE_PAGE_SIZE } from "@/features/quotations/queries";
import { todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function QuotationsPage({ searchParams }: PageProps<"/quotes">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "quotations.view")) return <NoAccess />;
  const t = await getTranslations();
  const canManage = can(user.role, "quotations.manage");
  const view = readListView(await searchParams);
  const { q, show, page } = view;
  const today = todayIST();

  const { rows, total } = await listQuotations(db, { q, show, userId: user.id }, today, page);
  const pageCount = Math.max(1, Math.ceil(total / QUOTE_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(quotesHref({ ...view, page: pageCount }));

  const chips: Chip[] = [
    { key: "all", label: t("quotations.chips.all"), href: quotesHref({ q }), active: !show },
    ...LIST_SHOWS.filter((key) => key !== "mine" || canManage).map((key) => ({
      key,
      label: t(`quotations.chips.${key}`),
      href: quotesHref({ q, show: key }),
      active: show === key,
    })),
  ];
  const add = canManage && (
    <Link href={newQuoteHref()} className={buttonVariants()}>
      <FilePlus2 aria-hidden />
      {t("quotations.add")}
    </Link>
  );

  return (
    <>
      <QuoteTabs role={user.role} active="quotes" />
      <PageHeader title={t("quotations.title")} description={t("quotations.description")} actions={add} />

      {total === 0 && !q && !show ? (
        <EmptyState
          icon={FileText}
          title={t("quotations.empty")}
          text={t(canManage ? "quotations.emptyText" : "quotations.emptyTextView")}
          action={add}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/quotes"
            defaultValue={q}
            label={t("quotations.searchLabel")}
            placeholder={t("quotations.searchPlaceholder")}
            submitLabel={t("quotations.search")}
            keep={{ show: show || undefined }}
          />
          <FilterChips label={t("quotations.filtersLabel")} chips={chips} />
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("quotations.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState icon={FileText} title={q ? t("quotations.emptySearch", { q }) : t("quotations.emptyFiltered")} />
          ) : (
            <QuoteList rows={rows} today={today} view={view} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => quotesHref({ ...view, page: target })}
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
