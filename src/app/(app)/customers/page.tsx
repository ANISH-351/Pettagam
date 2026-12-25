import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, UserPlus, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ContactIcons } from "@/components/shared/contact-buttons";
import { TagList } from "@/features/customers/components/tag-list";
import {
  CUSTOMER_PAGE_SIZE,
  customerTags,
  hasDeletedCustomers,
  listCustomers,
  type CustomerListRow,
} from "@/features/customers/queries";
import { CustomerTabs } from "@/features/enquiries/components/customer-tabs";
import { duesOf } from "@/features/money/queries";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "customers.view")) return <NoAccess />;
  const t = await getTranslations();
  const canDelete = can(user.role, "customers.delete");

  const params = await searchParams;
  const q = one(params.q).trim().slice(0, 100);
  const tag = one(params.tag).trim().slice(0, 40);
  const show = one(params.show);
  const deleted = canDelete && show === "deleted";
  const seesDues = can(user.role, "customers.viewOutstanding");
  const dues = seesDues && (show === "open" || show === "overdue") ? show : undefined;
  const page = Math.max(1, Math.floor(Number(one(params.page)) || 1));

  const hrefFor = (target: { q?: string; tag?: string; deleted?: boolean; dues?: "open" | "overdue"; page?: number }) => {
    const query = new URLSearchParams();
    if (target.q) query.set("q", target.q);
    if (target.tag) query.set("tag", target.tag);
    if (target.deleted) query.set("show", "deleted");
    else if (target.dues) query.set("show", target.dues);
    if (target.page && target.page > 1) query.set("page", String(target.page));
    const text = query.toString();
    return text ? `/customers?${text}` : "/customers";
  };

  const today = todayIST();
  const [{ rows, total }, topTags, anyDeleted] = await Promise.all([
    listCustomers(db, { q, tag: tag || undefined, deleted, dues, today }, page),
    customerTags(db, 6),
    canDelete ? hasDeletedCustomers(db) : Promise.resolve(false),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / CUSTOMER_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(hrefFor({ q, tag, deleted, dues, page: pageCount }));
  const owed = seesDues ? await duesOf(db, rows.map((row) => row.id), today) : null;

  const chipTags = topTags.map((item) => item.name);
  if (tag && !chipTags.some((name) => name.toLowerCase() === tag.toLowerCase())) chipTags.push(tag);
  const chips: Chip[] = [
    { key: "all", label: t("customers.chipAll"), href: hrefFor({ q }), active: !tag && !deleted && !dues },
    ...(seesDues
      ? (["open", "overdue"] as const).map((key) => ({
          key,
          label: t(`customers.chipDues.${key}`),
          href: hrefFor({ q, dues: key }),
          active: dues === key,
        }))
      : []),
    ...chipTags.map((name) => ({
      key: `tag-${name}`,
      label: name,
      href: hrefFor({ q, tag: name }),
      active: !deleted && !dues && name.toLowerCase() === tag.toLowerCase(),
    })),
    ...(anyDeleted || deleted
      ? [{ key: "deleted", label: t("customers.chipDeleted"), href: hrefFor({ q, deleted: true }), active: deleted }]
      : []),
  ];

  const addButton = can(user.role, "customers.create") ? (
    <Link href="/customers/new" className={buttonVariants({ className: "order-first sm:order-none" })}>
      <UserPlus aria-hidden />
      {t("customers.add")}
    </Link>
  ) : null;
  const importButton = can(user.role, "customers.import") ? (
    <Link href="/customers/import" className={buttonVariants({ variant: "outline" })}>
      <FileSpreadsheet aria-hidden />
      {t("customers.import")}
    </Link>
  ) : null;

  const noCustomersAtAll = total === 0 && !q && !tag && !deleted && !dues;
  const contactLabels = (row: CustomerListRow) => ({
    callLabel: t("customers.callName", { name: row.name }),
    whatsappLabel: t("customers.whatsappName", { name: row.name }),
  });
  const place = (row: CustomerListRow) => [row.city, row.contactPerson].filter(Boolean).join(" · ");
  const mobile = (row: CustomerListRow) =>
    row.phone ? (
      <span className="tabular-nums">{formatPhone(row.phone)}</span>
    ) : (
      <span className="text-muted-foreground">{t("customers.noPhone")}</span>
    );
  /** Red when something is overdue. */
  const owes = (row: CustomerListRow) => {
    const sum = owed?.get(row.id);
    return (
      sum && (
        <span className={cn("tabular-nums", sum.overdue.isZero() ? "text-muted-foreground" : "font-medium text-red-700")}>
          {formatMoney(sum.total)}
          <span className="sr-only"> {t(sum.overdue.isZero() ? "customers.toReceive" : "customers.overdue")}</span>
        </span>
      )
    );
  };
  const deletedBadge = (row: CustomerListRow) =>
    row.deletedAt ? <StatusBadge tone="grey">{t("customers.deletedBadge")}</StatusBadge> : null;

  return (
    <>
      <CustomerTabs role={user.role} active="customers" />
      <PageHeader
        title={t("customers.title")}
        description={t("customers.description")}
        actions={
          (importButton || addButton) && (
            <>
              {importButton}
              {addButton}
            </>
          )
        }
      />

      {noCustomersAtAll ? (
        <EmptyState
          icon={Users}
          title={t("customers.empty")}
          text={t("customers.emptyText")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {addButton}
              {importButton}
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/customers"
            defaultValue={q}
            label={t("customers.searchLabel")}
            placeholder={t("customers.searchPlaceholder")}
            submitLabel={t("customers.search")}
            keep={{ tag: tag || undefined, show: deleted ? "deleted" : dues }}
          />
          {chips.length > 1 && <FilterChips label={t("customers.filtersLabel")} chips={chips} />}
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("customers.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState
              icon={Users}
              title={
                q
                  ? t("customers.emptySearch", { q })
                  : deleted
                    ? t("customers.emptyDeleted")
                    : t("customers.emptyFiltered")
              }
            />
          ) : (
            <DataTable
              rows={rows}
              rowKey={(row) => row.id}
              rowHref={(row) => `/customers/${row.id}`}
              caption={t("customers.title")}
              columns={[
                {
                  key: "name",
                  header: t("customers.name"),
                  cell: (row) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {row.name}
                      {deletedBadge(row)}
                    </span>
                  ),
                },
                {
                  key: "place",
                  header: t("customers.city"),
                  cell: (row) => <span className="text-muted-foreground">{place(row)}</span>,
                },
                { key: "phone", header: t("customers.phone"), cell: mobile },
                ...(owed ? [{ key: "dues", header: t("customers.owes"), className: "text-right", cell: owes }] : []),
                { key: "tags", header: t("customers.tags"), cell: (row) => <TagList tags={row.tags} /> },
                {
                  key: "contact",
                  header: <span className="sr-only">{t("customers.whatsapp")}</span>,
                  className: "w-28 py-1 text-right",
                  cell: (row) => (
                    <span className="inline-flex">
                      <ContactIcons contact={row} {...contactLabels(row)} />
                    </span>
                  ),
                },
              ]}
              card={(row) => (
                <div className="grid grid-cols-1 gap-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{row.name}</p>
                    {deletedBadge(row)}
                  </div>
                  {place(row) && <p className="truncate text-sm text-muted-foreground">{place(row)}</p>}
                  <p className="flex flex-wrap gap-x-3 text-sm">
                    {mobile(row)}
                    {owes(row)}
                  </p>
                  <TagList tags={row.tags} className="mt-0.5" />
                </div>
              )}
              cardAside={(row) => <ContactIcons contact={row} {...contactLabels(row)} />}
            />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => hrefFor({ q, tag, deleted, dues, page: target })}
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
