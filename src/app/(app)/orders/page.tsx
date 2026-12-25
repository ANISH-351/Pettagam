import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList, ClipboardPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { OrderList } from "@/features/orders/components/order-list";
import { LIST_SHOWS, newOrderHref, ordersHref, readListView, type OrderListShow } from "@/features/orders/list-url";
import { listOrders, ORDER_PAGE_SIZE } from "@/features/orders/queries";
import { todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  const ctx = await getAppContext();
  const { role } = ctx.user;
  if (!can(role, "orders.view")) return <NoAccess />;
  const t = await getTranslations();
  const canManage = can(role, "orders.manage");
  const canCheck = can(role, "orders.checkRates");
  const read = readListView(await searchParams);
  // Unchecked rates are the owner's business; for anyone else that address shows the open orders.
  const view = read.show === "rates" && !canCheck ? { ...read, show: "open" as const } : read;
  const { q, show, page } = view;
  const today = todayIST();

  const { rows, total, counts } = await listOrders(ctx, { q, show }, today, page);
  const pageCount = Math.max(1, Math.ceil(total / ORDER_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(ordersHref({ ...view, page: pageCount }));

  const shownChips = LIST_SHOWS.filter((key) => key !== "rates" || show === "rates" || (canCheck && counts.rates > 0));
  const countOf = (key: OrderListShow) => (key in counts ? counts[key as keyof typeof counts] : 0);
  const chips: Chip[] = shownChips.map((key) => ({
    key,
    label: (
      <>
        {t(`orders.chips.${key}`)}
        {!q && countOf(key) > 0 && <span className="ml-1.5 tabular-nums opacity-75">{countOf(key)}</span>}
      </>
    ),
    href: ordersHref({ q, show: key }),
    active: show === key,
  }));
  const add = canManage && (
    <Link href={newOrderHref()} className={buttonVariants()}>
      <ClipboardPlus aria-hidden />
      {t("orders.add")}
    </Link>
  );
  const nothingYet = total === 0 && !q && (show === "all" || (show === "open" && (await ctx.db.order.count()) === 0));

  return (
    <>
      <PageHeader title={t("orders.title")} description={t("orders.description")} actions={add} />

      {nothingYet ? (
        <EmptyState
          icon={ClipboardList}
          title={t("orders.empty")}
          text={t(canManage ? "orders.emptyText" : "orders.emptyTextView")}
          action={add}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/orders"
            defaultValue={q}
            label={t("orders.searchLabel")}
            placeholder={t(can(role, "customers.view") ? "orders.searchPlaceholder" : "orders.searchPlaceholderName")}
            submitLabel={t("orders.search")}
          />
          <FilterChips label={t("orders.filtersLabel")} chips={chips} />
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("orders.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState icon={ClipboardList} title={q ? t("orders.emptySearch", { q }) : t(`orders.emptyChips.${show}`)} />
          ) : (
            <OrderList rows={rows} today={today} prices={can(role, "orders.viewPrices")} view={view} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => ordersHref({ ...view, page: target })}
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
