import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, ChevronRight, Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { DonePanel } from "@/features/follow-ups/components/done-panel";
import { FollowUpList } from "@/features/follow-ups/components/follow-up-list";
import { AddFollowUpButton, AddFollowUpPanel } from "@/features/follow-ups/components/follow-up-panels";
import { openRows } from "@/features/follow-ups/components/open-rows";
import { PersonFilter } from "@/features/follow-ups/components/person-filter";
import { FOLLOW_UP_VIEWS, followUpsHref, readListView } from "@/features/follow-ups/list-url";
import {
  FOLLOW_UP_PAGE_SIZE,
  followUpStaff,
  listFollowUps,
  nextFollowUp,
  peopleWithFollowUps,
} from "@/features/follow-ups/queries";
import { subjectOf } from "@/features/follow-ups/subject";
import { QuoteTabs } from "@/features/quotations/components/quote-tabs";
import { formatWithWeekday, toISODate, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function FollowUpsPage({ searchParams }: PageProps<"/follow-ups">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "followUps.view")) return <NoAccess />;
  const t = await getTranslations();
  const seesAll = can(user.role, "followUps.viewAll");
  const today = todayIST();

  const asked = readListView(await searchParams);
  const view = seesAll ? asked : { ...asked, person: "" };
  const { q, show, person, page } = view;

  const [{ rows, counts }, people, everyone] = await Promise.all([
    listFollowUps(db, user, view, today),
    followUpStaff(db),
    seesAll ? peopleWithFollowUps(db) : [],
  ]);
  const total = counts[show];
  const pageCount = Math.max(1, Math.ceil(total / FOLLOW_UP_PAGE_SIZE));
  if (rows.length === 0 && page > pageCount) redirect(followUpsHref({ ...view, page: pageCount }));

  const noneAtAll = !q && !person && Object.values(counts).every((count) => count === 0);
  const next =
    show === "today" && !q && rows.length === 0 && counts.upcoming > 0 ? await nextFollowUp(db, user, view, today) : null;
  const nextSubject = next && subjectOf(next);
  const form = { me: user.id, people, today: toISODate(today) };

  return (
    <>
      <QuoteTabs role={user.role} active="followUps" />
      <PageHeader
        title={t("followUps.title")}
        description={t("followUps.description")}
        actions={<AddFollowUpButton />}
      />

      {noneAtAll ? (
        <EmptyState
          icon={CalendarCheck}
          title={t("followUps.empty")}
          text={t("followUps.emptyText")}
          action={<AddFollowUpButton />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <SearchBar
            action="/follow-ups"
            defaultValue={q}
            label={t("followUps.searchLabel")}
            placeholder={t("followUps.searchPlaceholder")}
            submitLabel={t("followUps.search")}
            keep={{ show: show === "today" ? undefined : show, person: person || undefined }}
          />
          {seesAll && <PersonFilter view={view} me={user.id} people={everyone} />}
          <FilterChips
            label={t("followUps.viewsLabel")}
            chips={FOLLOW_UP_VIEWS.map((key) => ({
              key,
              label: (
                <>
                  {t(`followUps.views.${key}`)}
                  {key !== "done" && <span className="ml-1.5 tabular-nums opacity-75">{counts[key]}</span>}
                </>
              ),
              href: followUpsHref({ ...view, show: key, page: 1 }),
              active: show === key,
            }))}
          />
          {show === "today" && counts.overdue > 0 && (
            <Link
              href={followUpsHref({ ...view, show: "overdue", page: 1 })}
              className="flex min-h-12 items-center gap-2.5 rounded-xl bg-red-50 px-4 py-2 font-medium text-red-800 ring-1 ring-red-600/25 transition-colors hover:bg-red-100"
            >
              <Clock className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">{t("followUps.overdueLine", { count: counts.overdue })}</span>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-sm">
                {t("followUps.overdueShow")}
                <ChevronRight className="size-4" aria-hidden />
              </span>
            </Link>
          )}
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("followUps.count", { count: total })}
          </p>

          {rows.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title={q ? t("followUps.emptySearch", { q }) : t(`followUps.emptyView.${show}`)}
              text={
                next && nextSubject
                  ? t.rich("followUps.nextUp", {
                      nowrap: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
                      name: nextSubject.name,
                      day: formatWithWeekday(next.dueDate, await getTranslations("common")),
                    })
                  : undefined
              }
            />
          ) : (
            <FollowUpList rows={rows} view={view} today={today} showPerson={seesAll} />
          )}

          <Pagination
            page={Math.min(page, pageCount)}
            pageCount={pageCount}
            hrefFor={(target) => followUpsHref({ ...view, page: target })}
            labels={{
              previous: t("common.previous"),
              next: t("common.next"),
              pageOf: t("common.pageOf", { page: Math.min(page, pageCount), pages: pageCount }),
            }}
          />
        </div>
      )}

      <AddFollowUpPanel {...form} canAddEnquiry={can(user.role, "enquiries.manage")} />
      <DonePanel {...form} rows={openRows(rows)} />
    </>
  );
}
