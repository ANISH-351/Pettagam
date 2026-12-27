import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FilterChips } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { MoneyText } from "@/components/shared/text-formats";
import { SendSummary } from "@/features/dashboard/components/send-summary";
import { daySummary } from "@/features/dashboard/queries";
import { dayOf, readSummaryDay, summaryHref, SUMMARY_DAYS } from "@/features/dashboard/summary";
import { formatWithWeekday, toISODate, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";

/** One day in five numbers, and one tap to have them on the owner's own WhatsApp. */
export default async function SummaryPage({ searchParams }: PageProps<"/summary">) {
  const ctx = await getAppContext();
  const { user } = ctx;
  if (!can(user.role, "summary.view")) return <NoAccess />;
  const t = await getTranslations();
  const shown = readSummaryDay((await searchParams).day);
  const today = todayIST();
  const day = dayOf(shown, today);
  const summary = await daySummary(ctx, day, today);

  return (
    <>
      <PageHeader title={t(`summary.titles.${shown}`)} description={<span className="tabular-nums">{formatWithWeekday(day, await getTranslations("common"))}</span>} />
      <div className="grid max-w-xl grid-cols-1 gap-4">
        <FilterChips
          label={t("summary.whichDay")}
          chips={SUMMARY_DAYS.map((key) => ({ key, label: t(`summary.days.${key}`), href: summaryHref(key), active: key === shown }))}
        />
        <dl className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
          <Line label={t("summary.enquiries")} value={summary.enquiries} />
          <Line label={t("summary.quotes")} value={summary.quotes.count} notes={[summary.quotes.count > 0 && formatMoney(summary.quotes.value)]} />
          <Line
            label={t("summary.orders")}
            value={summary.orders.count}
            notes={[
              summary.orders.count > 0 && formatMoney(summary.orders.value),
              summary.orders.toCheck > 0 && t("summary.ratesToCheck", { count: summary.orders.toCheck }),
            ]}
          />
          <Line
            label={t("summary.received")}
            value={<MoneyText value={summary.received} />}
            notes={[
              // One way only: it would say the same amount twice.
              ...summary.byMode.map(({ mode, amount }) =>
                summary.byMode.length === 1 ? t(`payments.modes.${mode}`) : `${t(`payments.modes.${mode}`)} ${formatMoney(amount)}`,
              ),
              !summary.chequesWaiting.isZero() && t("summary.chequesWaiting", { amount: formatMoney(summary.chequesWaiting) }),
            ]}
          />
          <Line
            label={t("money.title")}
            value={<MoneyText value={summary.pending} />}
            notes={[!summary.overdue.isZero() && t("summary.overdue", { amount: formatMoney(summary.overdue) }), t("summary.asOfNow")]}
            alarm={!summary.overdue.isZero()}
          />
        </dl>
        <SendSummary key={shown} day={toISODate(day)} phone={user.phone} />
        <Link href="/settings/messages" className="inline-flex min-h-11 items-center justify-self-center text-sm font-medium text-primary underline-offset-4 hover:underline">
          {t("summary.changeText")}
        </Link>
      </div>
    </>
  );
}

/** `alarm`: the first note is red. */
function Line({ label, value, notes = [], alarm = false }: { label: string; value: React.ReactNode; notes?: (string | false)[]; alarm?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
      <dt className="min-w-0 wrap-anywhere">{label}</dt>
      <dd className="ml-auto text-xl font-semibold tabular-nums">{value}</dd>
      {notes.some(Boolean) && (
        <dd className="grid w-full justify-items-end text-right text-sm text-muted-foreground tabular-nums">
          {notes.filter(Boolean).map((note, index) => (
            <span key={index} className={cn(alarm && index === 0 && "font-medium text-red-700")}>
              {note}
            </span>
          ))}
        </dd>
      )}
    </div>
  );
}
