import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, Package, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { buttonVariants } from "@/components/ui/button";
import { ItemList } from "@/features/items/components/item-list";
import { itemsHref, readListView } from "@/features/items/list-url";
import { ITEM_PAGE_SIZE, itemCategories, itemChips, listItems } from "@/features/items/queries";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function ItemsPage({ searchParams }: PageProps<"/items">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "items.view")) return <NoAccess />;
  const t = await getTranslations();
  const canManage = can(user.role, "items.manage");
  const canDelete = can(user.role, "items.delete");
  const showRates = can(user.role, "items.viewRates");

  const asked = readListView(await searchParams);
  const view = asked.show === "deleted" && !canDelete ? { ...asked, show: "" as const } : asked;
  const { q, category, show, page } = view;

  const [{ rows, total }, topCategories, special] = await Promise.all([
    listItems(db, { q, category, noHsn: show === "noHsn", deleted: show === "deleted" }, page, showRates),
    itemCategories(db, 6),
    itemChips(db, canDelete),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / ITEM_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(itemsHref({ ...view, page: pageCount }));

  const same = (a: string, b: string) => a.toLocaleLowerCase("en-IN") === b.toLocaleLowerCase("en-IN");
  const chipNames = [...topCategories];
  if (category && !chipNames.some((name) => same(name, category))) chipNames.push(category);
  const chips: Chip[] = [
    { key: "all", label: t("items.chipAll"), href: itemsHref({ q }), active: !category && !show },
    ...chipNames.map((name) => ({
      key: `category-${name}`,
      label: name,
      href: itemsHref({ q, category: name }),
      active: !show && same(name, category),
    })),
    ...(special.noHsn || show === "noHsn"
      ? [{ key: "noHsn", label: t("items.chipNoHsn"), href: itemsHref({ q, show: "noHsn" }), active: show === "noHsn" }]
      : []),
    ...(special.deleted || show === "deleted"
      ? [{ key: "deleted", label: t("items.chipDeleted"), href: itemsHref({ q, show: "deleted" }), active: show === "deleted" }]
      : []),
  ];

  const addButton = canManage ? (
    <Link href="/items/new" className={buttonVariants({ className: "order-first sm:order-none" })}>
      <Plus aria-hidden />
      {t("items.add")}
    </Link>
  ) : null;
  const importButton = can(user.role, "items.import") ? (
    <Link href="/items/import" className={buttonVariants({ variant: "outline" })}>
      <FileSpreadsheet aria-hidden />
      {t("items.import")}
    </Link>
  ) : null;
  const buttons =
    addButton || importButton ? (
      <>
        {importButton}
        {addButton}
      </>
    ) : null;
  const noItemsAtAll = total === 0 && !q && !category && !show && !special.deleted;

  return (
    <>
      <PageHeader title={t("items.title")} description={t("items.description")} actions={buttons} />

      {noItemsAtAll ? (
        <EmptyState
          icon={Package}
          title={t("items.empty")}
          text={t(importButton ? "items.emptyText" : addButton ? "items.emptyTextAdd" : "items.emptyTextView")}
          action={buttons && <div className="flex flex-wrap justify-center gap-2">{buttons}</div>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/items"
            defaultValue={q}
            label={t("items.searchLabel")}
            placeholder={t("items.searchPlaceholder")}
            submitLabel={t("items.search")}
            keep={{ category: category || undefined, show: show || undefined }}
          />
          {chips.length > 1 && <FilterChips label={t("items.filtersLabel")} chips={chips} />}
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("items.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState
              icon={Package}
              title={
                q ? t("items.emptySearch", { q }) : show === "deleted" ? t("items.emptyDeleted") : t("items.emptyFiltered")
              }
            />
          ) : (
            <ItemList rows={rows} view={view} canEdit={canManage} showRates={showRates} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => itemsHref({ ...view, page: target })}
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
