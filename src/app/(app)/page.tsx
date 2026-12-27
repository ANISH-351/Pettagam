import Link from "next/link";
import { ListChecks } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { FirstSteps } from "@/features/dashboard/components/first-steps";
import { HomeCards } from "@/features/dashboard/components/home-cards";
import { HomeLists } from "@/features/dashboard/components/home-lists";
import { ReceivedChart } from "@/features/dashboard/components/received-chart";
import { homeData } from "@/features/dashboard/queries";
import { shortAmount, unitFor } from "@/features/dashboard/received";
import { summaryHref } from "@/features/dashboard/summary";
import { formatWithWeekday, todayIST } from "@/lib/dates";
import { D, formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** How the business stands, for each role what concerns it (plans/11-dashboard.md). */
export default async function HomePage() {
  const ctx = await getAppContext();
  const { user } = ctx;
  const today = todayIST();
  const [t, data] = await Promise.all([getTranslations(), homeData(ctx, today)]);
  const { home, received, setup } = data;

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{t("home.greeting", { name: user.name })}</h1>
          <p className="mt-1 text-muted-foreground tabular-nums">{formatWithWeekday(today, await getTranslations("common"))}</p>
        </div>
        {home.owner && (
          <Link href={summaryHref()} className={buttonVariants({ variant: "outline", className: "max-sm:w-full" })}>
            <ListChecks aria-hidden />
            {t("nav.summary")}
          </Link>
        )}
      </header>
      {setup && <FirstSteps setup={setup} />}
      <HomeCards data={data} />
      <HomeLists data={data} today={today} showPerson={can(user.role, "followUps.viewAll")}>
        {home.owner && received && <Received months={received} />}
      </HomeLists>
    </div>
  );
}

async function Received({ months }: { months: NonNullable<Awaited<ReturnType<typeof homeData>>["received"]> }) {
  const t = await getTranslations("home.chart");
  const largest = D.max(...months.map(({ amount }) => amount));
  const unit = unitFor(largest);
  const nameOf = (month: Date) => t(`months.${String(month.getUTCMonth() + 1) as "1"}`);
  return (
    <ReceivedChart
      title={t("title")}
      unit={t(`units.${unit}`)}
      bars={months.map(({ month, amount }, index) => ({
        key: month.toISOString(),
        month: nameOf(month),
        short: shortAmount(amount, unit),
        exact: t(index === months.length - 1 ? "soFar" : "ofMonth", {
          month: `${nameOf(month)} ${month.getUTCFullYear()}`,
          amount: formatMoney(amount),
        }),
        // Room for the number above the highest bar; a little money still shows as a line.
        height: amount.isZero() ? 0 : Math.max(1.5, amount.div(largest).times(82).toNumber()),
      }))}
    />
  );
}
