import { Building2, FileText, MessageSquarePlus, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ContactIcons } from "@/components/shared/contact-buttons";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDay } from "@/lib/dates";
import { followUpHref, type FollowUpListView } from "../list-url";
import type { FollowUpRow } from "../queries";
import { subjectOf, type Subject, type SubjectKind } from "../subject";
import { DoneButton } from "./done-panel";
import { DueBadge } from "./due-badge";

type Row = FollowUpRow & { subject: Subject };

/**
 * Cards on phones, a table from 768 px. `on` is the page it stands on: on the page of a customer, an
 * enquiry or a quotation, their name and number aren't repeated.
 */
export async function FollowUpList({
  rows,
  view,
  today,
  on,
  showPerson,
}: {
  rows: FollowUpRow[];
  view?: FollowUpListView;
  today: Date;
  on?: SubjectKind;
  /** The owner sees everyone's, so each one says whose it is. */
  showPerson: boolean;
}) {
  const t = await getTranslations("followUps");
  const full: Row[] = rows.flatMap((row) => {
    const subject = subjectOf(row);
    return subject ? [{ ...row, subject }] : [];
  });

  const about = ({ subject }: Row) => {
    // On a customer's page: only which enquiry or quotation it was. Elsewhere: who this is.
    if (subject.kind === on) return null;
    const { Icon, text } = {
      enquiry: { Icon: MessageSquarePlus, text: subject.requirement ?? t("kind.enquiry") },
      quotation: { Icon: FileText, text: subject.number },
      customer: { Icon: Building2, text: on ? null : subject.city },
    }[subject.kind];
    if (!text) return null;
    return (
      <span className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="line-clamp-1 min-w-0 wrap-anywhere">{text}</span>
      </span>
    );
  };
  // Under the day, not in a column of its own: with one more column the Done button wouldn't fit on a tablet.
  const person = ({ assignedTo }: Row) => (
    <span className="inline-flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
      <UserRound className="size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 wrap-anywhere">{assignedTo?.name ?? t("nobody")}</span>
    </span>
  );
  const badge = (row: Row) => <DueBadge followUp={row} today={today} />;
  const outcome = (row: Row) => {
    if (row.status === "OPEN") return null;
    const text = row.outcome ?? t(row.subject.kind === "quotation" ? "closedWithQuotation" : "closedWithEnquiry");
    return (
      <span className="text-sm font-normal text-muted-foreground">
        <span className="line-clamp-2 wrap-anywhere">{text}</span>
        {row.doneAt && <span className="tabular-nums">{formatDay(row.doneAt)}</span>}
      </span>
    );
  };
  const contact = (row: Row) =>
    on ? null : (
      <ContactIcons
        contact={row.subject.contact}
        callLabel={t("callName", { name: row.subject.name })}
        whatsappLabel={t("whatsappName", { name: row.subject.name })}
      />
    );
  const done = (row: Row, className?: string) =>
    row.status === "OPEN" && !row.subject.deleted ? (
      <DoneButton id={row.id} name={row.subject.name} variant="outline" className={className} />
    ) : null;

  const name: Column<Row> = {
    key: "name",
    header: t("who"),
    className: "max-w-56 min-w-28 whitespace-normal",
    cell: (row) => (
      <span className="grid gap-1 wrap-anywhere">
        {row.subject.name}
        {about(row)}
      </span>
    ),
  };
  const note: Column<Row> = {
    key: "note",
    header: t("note"),
    className: "max-w-96 min-w-48 whitespace-normal",
    cell: (row) => (
      <span className="grid gap-1">
        <span className="line-clamp-3 wrap-anywhere">{row.note}</span>
        {on && about(row)}
        {outcome(row)}
      </span>
    ),
  };

  return (
    <DataTable
      rows={full}
      rowKey={(row) => row.id}
      rowHref={(row) => followUpHref(row.id, view)}
      caption={t("title")}
      columns={[
        ...(on ? [note] : [name, note]),
        {
          key: "day",
          header: t("day"),
          className: "whitespace-normal",
          cell: (row) => (
            <span className="grid justify-items-start gap-1">
              {badge(row)}
              {showPerson && person(row)}
            </span>
          ),
        },
        {
          key: "actions",
          header: <span className="sr-only">{t("contact")}</span>,
          className: "px-2 py-1 text-right",
          cell: (row) => (
            // Below 1280 px Done goes under the icons, so that the text keeps its room.
            <span className="inline-flex max-w-36 flex-wrap items-center justify-end gap-1 xl:max-w-none xl:flex-nowrap">
              {contact(row)}
              {done(row)}
            </span>
          ),
        },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          {!on && <p className="font-medium wrap-anywhere">{row.subject.name}</p>}
          <p className={on ? "font-medium wrap-anywhere" : "line-clamp-3 wrap-anywhere"}>{row.note}</p>
          {about(row)}
          {outcome(row)}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {badge(row)}
            {showPerson && person(row)}
            {!on && row.status === "OPEN" && !row.subject.contact.phone && (
              <StatusBadge tone="amber">{t("noPhone")}</StatusBadge>
            )}
          </p>
        </div>
      )}
      cardFooter={(row) => (
        <>
          {contact(row)}
          {done(row, "ml-auto")}
        </>
      )}
    />
  );
}
