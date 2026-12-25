import { CalendarCheck, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, toISODate, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import { followUpStaff, subjectFollowUps, type SubjectOption } from "../queries";
import { DonePanel } from "./done-panel";
import { FollowUpList } from "./follow-up-list";
import { AddFollowUpButton, AddFollowUpPanel } from "./follow-up-panels";
import { openRows } from "./open-rows";

/** The Follow-ups tab on the page of a customer, an enquiry or a quotation: open ones first, then what happened. */
export async function SubjectFollowUps({
  ctx: { db, user },
  subject,
  deleted,
}: {
  ctx: AppContext;
  subject: SubjectOption;
  deleted: boolean;
}) {
  const t = await getTranslations("followUps");
  const today = todayIST();
  const [{ rows, colleagues }, people] = await Promise.all([
    subjectFollowUps(db, user, subject),
    followUpStaff(db),
  ]);
  const form = { me: user.id, people, today: toISODate(today) };

  return (
    <>
      {colleagues.length > 0 && (
        <ul className="grid gap-1 rounded-xl bg-secondary/60 px-4 py-3 text-sm ring-1 ring-foreground/10">
          {colleagues.map((colleague, index) => (
            <li key={index} className="flex items-start gap-2">
              <UserRound className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 wrap-anywhere">
                {t.rich("colleague", {
                  nowrap: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
                  name: colleague.name,
                  day: formatDate(colleague.dueDate),
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={t("emptyOfSubject")}
          action={!deleted && <AddFollowUpButton variant="outline" />}
        />
      ) : (
        <>
          {!deleted && <AddFollowUpButton variant="outline" className="justify-self-start" />}
          <FollowUpList rows={rows} today={today} on={subject.kind} showPerson={can(user.role, "followUps.viewAll")} />
        </>
      )}
      {!deleted && (
        <>
          <AddFollowUpPanel {...form} subject={subject} canAddEnquiry={false} />
          <DonePanel {...form} rows={openRows(rows)} />
        </>
      )}
    </>
  );
}
