import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, ChevronRight, FileText, MessageSquarePlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { History } from "@/features/activity/components/history";
import { NotNeededButton, ReopenButton } from "@/features/follow-ups/components/close-reopen";
import { DoneButton, DonePanel } from "@/features/follow-ups/components/done-panel";
import { DueBadge } from "@/features/follow-ups/components/due-badge";
import { ChangeFollowUpButton, ChangeFollowUpPanel } from "@/features/follow-ups/components/follow-up-panels";
import { openRows } from "@/features/follow-ups/components/open-rows";
import { followUpsHref, returnView } from "@/features/follow-ups/list-url";
import { followUpStaff, getFollowUp } from "@/features/follow-ups/queries";
import { subjectHref, subjectOf } from "@/features/follow-ups/subject";
import { formatDay, formatWithWeekday, toISODate, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function FollowUpPage({ params, searchParams }: PageProps<"/follow-ups/[id]">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "followUps.view")) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations();
  const tc = await getTranslations("common");
  const today = todayIST();

  // A colleague's follow-up isn't found either: staff can't tell it from one that doesn't exist.
  const [followUp, people] = await Promise.all([getFollowUp(db, user, id), followUpStaff(db)]);
  const subject = followUp && subjectOf(followUp);
  if (!followUp || !subject) notFound();
  const open = followUp.status === "OPEN";
  const { assignedTo } = followUp;
  const form = { me: user.id, people, today: toISODate(today) };
  const SubjectIcon = { customer: Building2, enquiry: MessageSquarePlus, quotation: FileText }[subject.kind];
  const added = formatDay(followUp.createdAt);
  const list = followUpsHref(returnView(query));

  const details: { key: string; label: string; value: React.ReactNode }[] = [
    {
      key: "note",
      label: t("followUps.note"),
      value: <span className="whitespace-pre-line">{followUp.note}</span>,
    },
    { key: "day", label: t("followUps.day"), value: formatWithWeekday(followUp.dueDate, tc) },
    { key: "assignedTo", label: t("followUps.assignedTo"), value: assignedTo?.name ?? t("followUps.nobody") },
  ];

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {subject.name}
            <DueBadge followUp={followUp} today={today} />
            {!subject.contact.phone && <StatusBadge tone="amber">{t("followUps.noPhone")}</StatusBadge>}
          </span>
        }
        back={{ href: list, label: t("followUps.title") }}
        className="mb-0"
        actions={
          <>
            <ContactButtons
              contact={subject.contact}
              callLabel={t("followUps.call")}
              whatsappLabel={t("followUps.whatsapp")}
            />
            {open && !subject.deleted && <ChangeFollowUpButton />}
          </>
        }
      />

      {subject.deleted ? (
        <p className="rounded-xl bg-slate-100 p-4 text-sm wrap-anywhere text-slate-800 ring-1 ring-slate-500/20">
          {t(`followUps.hiddenBanner.${subject.kind}`, { name: subject.name })}
        </p>
      ) : open ? (
        <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <h2 className="font-semibold">{t("followUps.nextStep")}</h2>
          <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
            <DoneButton id={followUp.id} name={subject.name} />
            <NotNeededButton id={followUp.id} name={subject.name} />
          </div>
        </section>
      ) : null}

      {!open && (
        <section className="grid justify-items-start gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <div className="grid gap-1">
            <h2 className="text-sm text-muted-foreground">
              {followUp.doneAt &&
                t(followUp.status === "DONE" ? "followUps.doneOn" : "followUps.closedOn", {
                  date: formatDay(followUp.doneAt),
                })}
            </h2>
            <p className="font-medium wrap-anywhere whitespace-pre-line">
              {followUp.outcome ??
                t(subject.kind === "quotation" ? "followUps.closedWithQuotation" : "followUps.closedWithEnquiry")}
            </p>
          </div>
          {!subject.deleted && <ReopenButton id={followUp.id} />}
        </section>
      )}

      <section className="rounded-xl bg-card ring-1 ring-foreground/10">
        <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("followUps.details")}</h2>
        <dl className="divide-y">
          {details.map((row) => (
            <div key={row.key} className="grid gap-0.5 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-3 sm:px-5">
              <dt className="text-sm text-muted-foreground">{row.label}</dt>
              <dd className="min-w-0 wrap-anywhere">{row.value}</dd>
            </div>
          ))}
        </dl>
        <Link
          href={subjectHref(subject)}
          className="flex min-h-14 items-center gap-3 rounded-b-xl border-t px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
        >
          <SubjectIcon className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">{t(`followUps.kind.${subject.kind}`)}</span>
            <span className="block font-medium wrap-anywhere">{subject.number ?? subject.name}</span>
            {subject.number && <span className="block text-sm wrap-anywhere text-muted-foreground">{subject.name}</span>}
            {!subject.number && (subject.requirement ?? subject.city) && (
              <span className="line-clamp-3 text-sm wrap-anywhere text-muted-foreground">
                {subject.requirement ?? subject.city}
              </span>
            )}
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </section>

      <p className="text-sm text-muted-foreground">
        {followUp.isAuto
          ? t("followUps.addedByApp", { date: added })
          : followUp.createdBy
            ? t("followUps.addedBy", { name: followUp.createdBy.name, date: added })
            : t("followUps.addedOn", { date: added })}
      </p>

      <History entityType="followUp" entityId={followUp.id} title={t("followUps.history")} />

      {open && !subject.deleted && (
        <>
          <DonePanel {...form} rows={openRows([followUp])} />
          <ChangeFollowUpPanel
            {...form}
            id={followUp.id}
            saved={{
              note: followUp.note,
              dueDate: toISODate(followUp.dueDate),
              assignedToId: followUp.assignedToId ?? "",
            }}
            subject={{
              kind: subject.kind,
              id: subject.id,
              name: subject.name,
              detail: subject.number ?? subject.requirement?.replace(/\s+/g, " ").slice(0, 80) ?? subject.city,
            }}
            leaveTo={list}
            current={assignedTo ?? { id: "", name: t("followUps.nobody") }}
          />
        </>
      )}
    </div>
  );
}
