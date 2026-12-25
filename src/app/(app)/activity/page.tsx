import Form from "next/form";
import Link from "next/link";
import { History } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ActivityList } from "@/features/activity/components/activity-list";
import { ACTIVITY_PAGE_SIZE, listActivity } from "@/features/activity/queries";
import { parseISODate } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { ENTITY_TYPES } from "@/server/activity-log";
import { getAppContext } from "@/server/auth/current-user";

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "activity.view")) return <NoAccess />;
  const t = await getTranslations();

  const params = await searchParams;
  const userId = one(params.user);
  const type = one(params.type);
  const fromText = one(params.from);
  const toText = one(params.to);
  const from = parseISODate(fromText) ?? undefined;
  const to = parseISODate(toText) ?? undefined;
  const requestedPage = Math.max(1, Math.floor(Number(one(params.page)) || 1));

  const people = await db.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  const filters = {
    userId: people.some((person) => person.id === userId) ? userId : undefined,
    entityType: (ENTITY_TYPES as readonly string[]).includes(type) ? type : undefined,
    from,
    to,
  };
  const filtered = Boolean(filters.userId || filters.entityType || from || to);
  const { rows, total } = await listActivity(db, filters, requestedPage);
  const pageCount = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    if (filters.userId) query.set("user", filters.userId);
    if (filters.entityType) query.set("type", filters.entityType);
    if (from) query.set("from", fromText);
    if (to) query.set("to", toText);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/activity?${text}` : "/activity";
  };

  return (
    <>
      <PageHeader title={t("activity.title")} description={t("activity.description")} />

      <Form
        action="/activity"
        className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 md:grid-cols-4 md:items-end xl:grid-cols-[1fr_1fr_9rem_9rem_auto]"
      >
        <div className="col-span-2 grid gap-1.5 md:col-span-1">
          <Label htmlFor="filter-user">{t("activity.person")}</Label>
          <NativeSelect id="filter-user" name="user" defaultValue={filters.userId ?? ""}>
            <NativeSelectOption value="">{t("activity.everyone")}</NativeSelectOption>
            {people.map((person) => (
              <NativeSelectOption key={person.id} value={person.id}>
                {person.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="col-span-2 grid gap-1.5 md:col-span-1">
          <Label htmlFor="filter-type">{t("activity.type")}</Label>
          <NativeSelect id="filter-type" name="type" defaultValue={filters.entityType ?? ""}>
            <NativeSelectOption value="">{t("activity.allTypes")}</NativeSelectOption>
            {ENTITY_TYPES.map((entityType) => (
              <NativeSelectOption key={entityType} value={entityType}>
                {t(`activity.entities.${entityType}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="filter-from">{t("activity.from")}</Label>
          <Input id="filter-from" name="from" type="date" defaultValue={from ? fromText : ""} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="filter-to">{t("activity.to")}</Label>
          <Input id="filter-to" name="to" type="date" defaultValue={to ? toText : ""} />
        </div>
        <div className="col-span-2 flex gap-2 md:col-span-4 md:justify-end xl:col-span-1">
          <Button type="submit" className="flex-1 md:flex-none">
            {t("common.show")}
          </Button>
          {filtered && (
            <Link href="/activity" className={buttonVariants({ variant: "ghost" })}>
              {t("common.clear")}
            </Link>
          )}
        </div>
      </Form>

      {rows.length === 0 ? (
        <EmptyState icon={History} title={filtered ? t("activity.emptyFiltered") : t("activity.empty")} />
      ) : (
        <div className="rounded-xl bg-card ring-1 ring-foreground/10">
          <ActivityList rows={rows} />
        </div>
      )}

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={hrefFor}
        labels={{
          previous: t("common.previous"),
          next: t("common.next"),
          pageOf: t("common.pageOf", { page, pages: pageCount }),
        }}
      />
    </>
  );
}
