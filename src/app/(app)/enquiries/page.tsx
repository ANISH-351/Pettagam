import { redirect } from "next/navigation";
import { MessageSquarePlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { CustomerTabs } from "@/features/enquiries/components/customer-tabs";
import { EnquiryList } from "@/features/enquiries/components/enquiry-list";
import { AddEnquiryButton, AddEnquiryPanel } from "@/features/enquiries/components/enquiry-panels";
import { enquiriesHref, readListView } from "@/features/enquiries/list-url";
import { ENQUIRY_PAGE_SIZE, hasDeletedEnquiries, lastSource, listEnquiries } from "@/features/enquiries/queries";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

const CHIPS = ["new", "quoted", "won", "lost", "mine"] as const;

export default async function EnquiriesPage({ searchParams }: PageProps<"/enquiries">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "enquiries.manage")) return <NoAccess />;
  const t = await getTranslations();
  const canDelete = can(user.role, "enquiries.delete");

  const asked = readListView(await searchParams);
  const view = asked.show === "deleted" && !canDelete ? { ...asked, show: "" as const } : asked;
  const { q, show, page } = view;

  const [{ rows, total }, anyDeleted, source] = await Promise.all([
    listEnquiries(db, { q, show, userId: user.id }, page),
    canDelete ? hasDeletedEnquiries(db) : Promise.resolve(false),
    lastSource(),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / ENQUIRY_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(enquiriesHref({ ...view, page: pageCount }));

  const chips: Chip[] = [
    { key: "all", label: t("enquiries.chips.all"), href: enquiriesHref({ q }), active: !show },
    ...CHIPS.map((key) => ({
      key,
      label: t(`enquiries.chips.${key}`),
      href: enquiriesHref({ q, show: key }),
      active: show === key,
    })),
    ...(anyDeleted || show === "deleted"
      ? [
          {
            key: "deleted",
            label: t("enquiries.chips.deleted"),
            href: enquiriesHref({ q, show: "deleted" }),
            active: show === "deleted",
          },
        ]
      : []),
  ];
  const noneAtAll = total === 0 && !q && !show && !anyDeleted;

  return (
    <>
      <CustomerTabs role={user.role} active="enquiries" />
      <PageHeader title={t("enquiries.title")} description={t("enquiries.description")} actions={<AddEnquiryButton />} />

      {noneAtAll ? (
        <EmptyState
          icon={MessageSquarePlus}
          title={t("enquiries.empty")}
          text={t("enquiries.emptyText")}
          action={<AddEnquiryButton />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/enquiries"
            defaultValue={q}
            label={t("enquiries.searchLabel")}
            placeholder={t("enquiries.searchPlaceholder")}
            submitLabel={t("enquiries.search")}
            keep={{ show: show || undefined }}
          />
          <FilterChips label={t("enquiries.filtersLabel")} chips={chips} />
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("enquiries.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState
              icon={MessageSquarePlus}
              title={
                q
                  ? t("enquiries.emptySearch", { q })
                  : show === "deleted"
                    ? t("enquiries.emptyDeleted")
                    : t("enquiries.emptyFiltered")
              }
            />
          ) : (
            <EnquiryList rows={rows} view={view} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => enquiriesHref({ ...view, page: target })}
            labels={{
              previous: t("common.previous"),
              next: t("common.next"),
              pageOf: t("common.pageOf", { page: Math.min(page, pageCount), pages: pageCount }),
            }}
          />
        </div>
      )}

      <AddEnquiryPanel
        saved={{ name: "", phone: "", requirement: "", source, customerId: "", assignedToId: "" }}
        canRestore={can(user.role, "customers.delete")}
      />
    </>
  );
}
