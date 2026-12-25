import { Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import type { EnquiryStatus } from "@/generated/prisma/enums";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ageInDays, isWaiting } from "../status";

const TONES: Record<EnquiryStatus, StatusTone> = { NEW: "amber", QUOTED: "amber", WON: "green", LOST: "red" };

export async function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  const t = await getTranslations("enquiries.statuses");
  return <StatusBadge tone={TONES[status]}>{t(status)}</StatusBadge>;
}

/** "Today", "4 days", or in red "Waiting 4 days" when nobody has given a price yet. Won and Lost: the date. */
export async function EnquiryAge({
  status,
  createdAt,
  className,
}: {
  status: EnquiryStatus;
  createdAt: Date;
  className?: string;
}) {
  const t = await getTranslations("enquiries");
  const date = formatDay(createdAt);
  if (status === "WON" || status === "LOST") return <span className={cn("tabular-nums", className)}>{date}</span>;

  const days = ageInDays(createdAt);
  if (isWaiting(status, days)) {
    return (
      <span className={cn("inline-flex items-center gap-1 font-medium text-red-700", className)} title={date}>
        <Clock className="size-3.5 shrink-0" aria-hidden />
        {t("waiting", { days })}
      </span>
    );
  }
  return (
    <span className={className} title={date}>
      {days === 0 ? t("today") : days === 1 ? t("yesterday") : t("days", { days })}
    </span>
  );
}
