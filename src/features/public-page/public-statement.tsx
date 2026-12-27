import { getTranslations } from "next-intl/server";
import { MoneyText } from "@/components/shared/text-formats";
import type { Statement } from "@/features/money/statement";
import type { Seller } from "@/features/documents/document";
import type { AppLocale } from "@/i18n/config";
import { daysBetween, formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { HowToPay } from "./how-to-pay";
import { PublicShell } from "./public-shell";

/** All open bills of a customer, as they are today (plans/09-payments.md, default 20). */
export async function PublicStatement({
  token,
  locale,
  statement,
  seller,
}: {
  token: string;
  locale: AppLocale;
  statement: Statement;
  seller: Seller;
}) {
  const t = await getTranslations({ locale, namespace: "publicPage" });
  const { customer, today, bills, total, overdue, ask, lastPayment, cheques } = statement;
  return (
    <PublicShell
      token={token}
      locale={locale}
      seller={seller}
      title={t("statementTitle")}
      subtitle={<p className="text-sm text-muted-foreground">{t("statementFor", { name: customer.name, date: formatDate(today) })}</p>}
      whatsappText={t("statementWhatsappText", { name: customer.name })}
      after={
        <HowToPay
          seller={seller}
          locale={locale}
          amount={ask}
          about={bills.length === 1 ? bills[0].number : customer.name}
          paidText={t("paidStatementText", { amount: formatMoney(ask), name: customer.name })}
        />
      }
    >
      <section className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          <div>
            <dt className="text-sm text-muted-foreground">{t("toPay")}</dt>
            <dd className="text-2xl font-semibold">
              <MoneyText value={total} />
            </dd>
          </div>
          {!overdue.isZero() && (
            <div>
              <dt className="text-sm text-muted-foreground">{t("ofItOverdue")}</dt>
              <dd className="text-2xl font-semibold text-red-700">
                <MoneyText value={overdue} />
              </dd>
            </div>
          )}
        </dl>
        {bills.length === 0 ? (
          <p>{t(cheques.length > 0 ? "chequeWaiting" : "nothingOpen")}</p>
        ) : (
          <ul className="divide-y border-t" aria-label={t("statementTitle")}>
            {bills.map((bill) => {
              const late = daysBetween(bill.dueDate, today);
              return (
                <li key={bill.id} className="py-2.5">
                  <p className="flex items-baseline justify-between gap-4 font-medium">
                    <span className="min-w-0 wrap-anywhere">{bill.number}</span>
                    <MoneyText value={bill.balanceDue} className="shrink-0" />
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
                    <span>{t("billDate", { date: formatDate(bill.invoiceDate) })}</span>
                    {late > 0 ? (
                      <span className="text-red-700">{t("billLate", { date: formatDate(bill.dueDate), days: late })}</span>
                    ) : (
                      <span>{t("billDue", { date: formatDate(bill.dueDate) })}</span>
                    )}
                    {!bill.balanceDue.equals(bill.grandTotal) && <span>{t("billOf", { total: formatMoney(bill.grandTotal) })}</span>}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {cheques.length > 0 && (
          <div className="grid gap-1.5 border-t pt-3">
            <h2 className="font-medium">{t("chequesTitle")}</h2>
            <ul className="grid gap-1 text-sm">
              {cheques.map((cheque) => (
                <li key={cheque.id} className="flex items-baseline justify-between gap-4 tabular-nums">
                  <span className="min-w-0 wrap-anywhere text-muted-foreground">
                    {t("chequeLine", { number: cheque.chequeNumber, bank: cheque.bankName, date: formatDate(cheque.chequeDate) })}
                  </span>
                  <MoneyText value={cheque.amount} className="shrink-0" />
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">{t("chequesText")}</p>
          </div>
        )}
        {lastPayment && (
          <p className="border-t pt-3 text-sm text-muted-foreground tabular-nums">
            {t("lastPayment", { amount: formatMoney(lastPayment.amount), date: formatDate(lastPayment.date) })}
          </p>
        )}
      </section>
    </PublicShell>
  );
}
