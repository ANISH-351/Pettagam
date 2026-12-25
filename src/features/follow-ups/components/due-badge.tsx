import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/shared/status-badge";
import type { FollowUpStatus } from "@/generated/prisma/enums";
import { formatWithWeekday } from "@/lib/dates";
import { daysLate, dueState } from "../due";

/** Due today amber, overdue red with the days, upcoming grey with the date, done green, not needed grey. */
export async function DueBadge({
  followUp,
  today,
}: {
  followUp: { status: FollowUpStatus; dueDate: Date };
  today: Date;
}) {
  const t = await getTranslations("followUps");
  const tc = await getTranslations("common");
  switch (dueState(followUp, today)) {
    case "today":
      return <StatusBadge tone="amber">{t("dueToday")}</StatusBadge>;
    case "overdue":
      return <StatusBadge tone="red">{t("late", { days: daysLate(followUp.dueDate, today) })}</StatusBadge>;
    case "upcoming":
      return <StatusBadge tone="grey">{formatWithWeekday(followUp.dueDate, tc)}</StatusBadge>;
    case "done":
      return <StatusBadge tone="green">{t("doneBadge")}</StatusBadge>;
    case "cancelled":
      return <StatusBadge tone="grey">{t("notNeededBadge")}</StatusBadge>;
  }
}
