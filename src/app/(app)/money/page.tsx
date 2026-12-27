import Link from "next/link";
import { IndianRupee, PartyPopper } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips, type Chip } from "@/components/shared/filter-chips";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchBar } from "@/components/shared/search-bar";
import { MoneyText } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { AgeBar } from "@/features/money/components/age-bar";
import { DebtorList } from "@/features/money/components/debtor-list";
import { ChequesLine } from "@/features/cheques/components/cheques-line";
import { notCleared } from "@/features/cheques/queries";
import { RemindPanel } from "@/features/money/components/remind-panel";
import { MONEY_SHOWS, moneyHref, readMoneyView } from "@/features/money/list-url";
import { moneyToReceive } from "@/features/money/queries";
import { remindersFor, reminderTexts } from "@/features/money/remind";
import { REMIND_PROBLEMS } from "@/features/money/reminder";
import { newPaymentHref, paymentsHref } from "@/features/payments/list-url";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function MoneyPage({ searchParams }: PageProps<"/money">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "payments.view")) return <NoAccess />;
  const t = await getTranslations();
  const query = await searchParams;
  const view = readMoneyView(query);
  const { q, show, age } = view;
  const today = todayIST();
  const canManage = can(user.role, "payments.manage");

  const { rows, found, foundTotal, totals, page, pages } = await moneyToReceive(db, user.companyId, view, today);
  const [reminders, texts, company, cheques] = await Promise.all([
    canManage ? remindersFor(ctx, rows.filter((row) => !row.deleted)) : [],
    reminderTexts(db),
    db.company.findUniqueOrThrow({ where: { id: user.companyId }, select: { upiId: true, bankAccountNumber: true } }),
    notCleared(db),
  ]);
  const chips: Chip[] = MONEY_SHOWS.map((key) => ({
    key,
    label: key === "overdue" ? t("money.chips.overdue", { count: totals.late }) : t(`money.chips.${key}`),
    href: moneyHref({ q, show: key, age }),
    active: show === key,
  }));
  const filtered = q !== "" || show !== "all" || age !== null;

  return (
    <>
      <PageHeader
        title={t("money.title")}
        description={t("money.description")}
        actions={
          <>
            {canManage && (
              <Link href={newPaymentHref()} className={buttonVariants()}>
                <IndianRupee aria-hidden />
                {t("payments.recordPayment")}
              </Link>
            )}
            <Link href={paymentsHref()} className={buttonVariants({ variant: "outline" })}>
              {t("money.allPayments")}
            </Link>
          </>
        }
      />
      {can(user.role, "settings.manage") && !company.upiId && !company.bankAccountNumber && (
        <p className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-600/30">
          {t("money.noWayToPay")}
          <Link href="/settings/bank" className={buttonVariants({ variant: "outline", className: "bg-white" })}>
            {t("settings.bank.title")}
          </Link>
        </p>
      )}

      {totals.customers === 0 ? (
        <EmptyState
          icon={PartyPopper}
          title={t("money.empty")}
          text={t("money.emptyText")}
          action={cheques.inHand.plus(cheques.atBank).isZero() ? undefined : <ChequesLine {...cheques} />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <section className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
            <dl className="flex flex-wrap gap-x-10 gap-y-3">
              <div>
                <dt className="text-sm text-muted-foreground">{t("money.total")}</dt>
                <dd className="text-2xl font-semibold">
                  <MoneyText value={totals.total} />
                </dd>
                <dd className="text-sm text-muted-foreground">{t("money.customers", { count: totals.customers })}</dd>
              </div>
              {!totals.overdue.isZero() && (
                <div>
                  <dt className="text-sm text-muted-foreground">{t("money.ofItOverdue")}</dt>
                  <dd className="text-2xl font-semibold text-red-700">
                    <MoneyText value={totals.overdue} />
                  </dd>
                  <dd className="text-sm text-muted-foreground">{t("money.customers", { count: totals.late })}</dd>
                </div>
              )}
            </dl>
            <ChequesLine {...cheques} />
            <AgeBar totals={totals} view={view} />
          </section>

          <div className="grid grid-cols-1 gap-3">
            <SearchBar
              action="/money"
              defaultValue={q}
              label={t("money.searchLabel")}
              placeholder={t("money.searchPlaceholder")}
              submitLabel={t("money.search")}
              keep={{ show: show === "all" ? undefined : show, age: age ?? undefined }}
            />
            <FilterChips label={t("money.filtersLabel")} chips={chips} />
            {filtered && (
              <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground tabular-nums" aria-live="polite">
                <span>
                  {t("money.found", { count: found, amount: formatMoney(foundTotal) })}
                  {age && ` · ${t("money.withAge", { age: t(`money.ages.${age}`) })}`}
                </span>
                {age && (
                  <Link href={moneyHref({ q, show })} className="-my-2 py-2.5 font-medium text-primary underline-offset-4 hover:underline">
                    {t("money.allAges")}
                  </Link>
                )}
              </p>
            )}
            {rows.length === 0 ? (
              <EmptyState icon={IndianRupee} title={q ? t("money.emptySearch", { q }) : t("money.emptyFiltered")} />
            ) : (
              <DebtorList rows={rows} today={today} canManage={canManage} />
            )}
            <Pagination
              page={page}
              pageCount={pages}
              hrefFor={(target) => moneyHref({ ...view, page: target })}
              labels={{
                previous: t("common.previous"),
                next: t("common.next"),
                pageOf: t("common.pageOf", { page, pages }),
              }}
            />
          </div>
        </div>
      )}
      {canManage && (
        <RemindPanel
          reminders={reminders}
          texts={texts}
          from="money"
          problem={REMIND_PROBLEMS.find((code) => code === query.remindProblem) ?? null}
        />
      )}
    </>
  );
}
