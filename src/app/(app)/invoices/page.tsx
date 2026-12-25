import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePlus2, ReceiptText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { InvoiceList } from "@/features/invoices/components/invoice-list";
import { invoicesHref, LIST_SHOWS, newInvoiceHref, readListView } from "@/features/invoices/list-url";
import { INVOICE_PAGE_SIZE, listInvoices } from "@/features/invoices/queries";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "invoices.view")) return <NoAccess />;
  const t = await getTranslations();
  const view = readListView(await searchParams);
  const { q, show, page } = view;
  const today = todayIST();

  const { rows, total, toReceive, counts } = await listInvoices(db, { q, show }, today, page);
  const pageCount = Math.max(1, Math.ceil(total / INVOICE_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(invoicesHref({ ...view, page: pageCount }));

  const chips: Chip[] = LIST_SHOWS.map((key) => {
    const count = key === "unpaid" || key === "overdue" ? counts[key] : 0;
    return {
      key,
      label: (
        <>
          {t(`invoices.chips.${key}`)}
          {!q && count > 0 && <span className="ml-1.5 tabular-nums opacity-75">{count}</span>}
        </>
      ),
      href: invoicesHref({ q, show: key }),
      active: show === key,
    };
  });
  const add = can(user.role, "invoices.manage") && (
    <Link href={newInvoiceHref()} className={buttonVariants()}>
      <FilePlus2 aria-hidden />
      {t("invoices.add")}
    </Link>
  );
  const nothingYet = total === 0 && !q && (show === "all" || (show === "unpaid" && (await db.invoice.count()) === 0));

  return (
    <>
      <PageHeader title={t("invoices.title")} description={t("invoices.description")} actions={add} />

      {nothingYet ? (
        <EmptyState icon={ReceiptText} title={t("invoices.empty")} text={t("invoices.emptyText")} action={add} />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/invoices"
            defaultValue={q}
            label={t("invoices.searchLabel")}
            placeholder={t("invoices.searchPlaceholder")}
            submitLabel={t("invoices.search")}
          />
          <FilterChips label={t("invoices.filtersLabel")} chips={chips} />
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground" aria-live="polite">
            <span>{t("invoices.count", { count: total })}</span>
            {!toReceive.isZero() && (
              <span className="font-medium text-foreground tabular-nums">
                {t("invoices.toReceive", { amount: formatMoney(toReceive) })}
              </span>
            )}
          </p>

          {rows.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={q ? t("invoices.emptySearch", { q }) : t(`invoices.emptyChips.${show}`)}
            />
          ) : (
            <InvoiceList rows={rows} today={today} view={view} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => invoicesHref({ ...view, page: target })}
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
