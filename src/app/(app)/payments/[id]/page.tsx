import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, CopyPlus, IndianRupee } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { ChequeBadge } from "@/features/cheques/components/cheque-badge";
import { ChequeBox } from "@/features/cheques/components/cheque-box";
import { chequesHref, returnView as returnToCheques } from "@/features/cheques/list-url";
import { invoiceHref } from "@/features/invoices/list-url";
import { RemindButton, RemindPanel } from "@/features/money/components/remind-panel";
import { remindersFor, reminderTexts } from "@/features/money/remind";
import { orderHref } from "@/features/orders/list-url";
import { counts } from "@/features/payments/advance";
import { CancelReceipt } from "@/features/payments/components/advance-panels";
import { ChooseBills } from "@/features/payments/components/receipt-actions";
import { newPaymentHref, paymentsHref, returnView } from "@/features/payments/list-url";
import { billChoice, getPayment } from "@/features/payments/queries";
import { formatDay, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";

export default async function PaymentPage({ params, searchParams }: PageProps<"/payments/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "payments.view")) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations("payments");
  const payment = await getPayment(db, id);
  if (!payment) notFound();
  const valid = counts(payment);
  const { number, customer, order, cheque, amount, tdsAmount, discountAmount, unallocated, allocations } = payment;
  const canManage = can(user.role, "payments.manage");
  const today = todayIST();
  // After a bounce: call them, remind them, or take another payment (plans/10-cheques.md, default 16).
  const bounced = canManage && payment.status === "BOUNCED" && !customer.deletedAt;
  const [choice, history, person, texts, tq, tc] = await Promise.all([
    canManage && valid && !customer.deletedAt ? billChoice(db, payment, today) : null,
    entityHistory(db, "payment", id, 30),
    bounced
      ? db.customer.findUnique({
          where: { id: customer.id },
          select: { id: true, name: true, contactPerson: true, phone: true, whatsappPhone: true },
        })
      : null,
    bounced ? reminderTexts(db) : null,
    getTranslations("cheques"),
    getTranslations("customers"),
  ]);
  const reminders = person ? await remindersFor(ctx, [person]) : [];
  const cheques = returnToCheques(query);
  const label = `${number} · ${customer.name}`;
  const deducted = tdsAmount.plus(discountAmount);
  const made = formatDay(payment.createdAt);

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {number}
            {cheque ? (
              <ChequeBadge status={cheque.status} payment={payment.status} />
            ) : (
              <StatusBadge tone={valid ? "green" : "grey"}>{t(`states.${payment.status}`)}</StatusBadge>
            )}
          </span>
        }
        description={
          <Link href={`/customers/${customer.id}?tab=payments`} className="-my-2.5 inline-block py-2.5 font-medium text-foreground underline-offset-4 hover:underline">
            {customer.name}
          </Link>
        }
        back={cheques ? { href: chequesHref(cheques), label: tq("title") } : { href: paymentsHref(returnView(query)), label: t("title") }}
        className="mb-0"
      />

      <section
        className={cn("grid gap-4 rounded-xl p-4 ring-1 sm:p-5", valid ? "bg-card ring-foreground/10" : "bg-slate-100 text-slate-800 ring-slate-500/20")}
      >
        <div>
          <p className={cn("text-2xl font-semibold tabular-nums", !valid && "line-through opacity-70")}>{formatMoney(amount)}</p>
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
            <span>{t(`modes.${payment.mode}`)}</span>
            <DateText value={payment.paymentDate} />
            {payment.reference && <span className="wrap-anywhere">{t("referenceIs", { reference: payment.reference })}</span>}
          </p>
        </div>
        {!deducted.isZero() && (
          <dl className="grid gap-1 text-sm sm:max-w-xs">
            {!tdsAmount.isZero() && <Row label={t("tds")} value={tdsAmount} />}
            {!discountAmount.isZero() && <Row label={t("discount")} value={discountAmount} />}
          </dl>
        )}
        {payment.note && <p className="text-sm wrap-anywhere whitespace-pre-line">{payment.note}</p>}
        {payment.cancelReason && <p className="text-sm wrap-anywhere whitespace-pre-line">{t("cancelledBecause", { reason: payment.cancelReason })}</p>}
        {canManage && (
          <div className="flex flex-wrap gap-2 empty:hidden *:grow sm:*:grow-0">
            {choice && choice.bills.length > 0 && (
              <ChooseBills
                id={id}
                stamp={payment.updatedAt.toISOString()}
                label={label}
                toUse={amount.plus(deducted).toFixed(2)}
                deducted={deducted.toFixed(2)}
                free={!unallocated.isZero()}
                {...choice}
              />
            )}
            {payment.status === "CANCELLED" && !customer.deletedAt && (
              <Link href={newPaymentHref({ again: id })} className={buttonVariants({ variant: "outline" })}>
                <CopyPlus aria-hidden />
                {t("recordAgain")}
              </Link>
            )}
            {cheque && valid && query.saved === "1" && !customer.deletedAt && (
              <Link href={newPaymentHref({ customer: customer.id, by: "cheque" })} className={buttonVariants({ variant: "outline" })}>
                <Banknote aria-hidden />
                {tq("another")}
              </Link>
            )}
            {valid && <CancelReceipt id={id} number={number} label={`${formatMoney(amount)} · ${customer.name}`} withText />}
          </div>
        )}
      </section>

      {cheque && (
        <ChequeBox payment={payment} cheque={cheque} today={today} canManage={canManage && !customer.deletedAt}>
          {person && (
            <>
              <Link href={newPaymentHref({ customer: person.id })} className={buttonVariants({ variant: "outline" })}>
                <IndianRupee aria-hidden />
                {t("recordOther")}
              </Link>
              <RemindButton customer={person} />
              <ContactButtons contact={person} callLabel={tc("call")} />
            </>
          )}
        </ChequeBox>
      )}

      {valid && (
        <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <h2 className="font-semibold">{t("usedFor")}</h2>
          <ul className="grid gap-1 empty:hidden">
            {allocations.map(({ invoice, amount: share }) => (
              <li key={invoice.id}>
                <Link href={invoiceHref(invoice.id)} className="-mx-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium wrap-anywhere">{invoice.number}</span>
                    {invoice.balanceDue.isZero() ? (
                      <StatusBadge tone={payment.status === "PENDING" ? "amber" : "green"}>
                        {t(payment.status === "PENDING" ? "billByCheque" : "billPaid")}
                      </StatusBadge>
                    ) : (
                      <span className="text-sm text-muted-foreground tabular-nums">{t("billLeft", { amount: formatMoney(invoice.balanceDue) })}</span>
                    )}
                  </span>
                  <MoneyText value={share} />
                </Link>
              </li>
            ))}
          </ul>
          {!unallocated.isZero() && (
            <p className={cn("text-sm tabular-nums", allocations.length > 0 && "border-t pt-3")}>
              {order && choice && !choice.bills.length
                ? t("waitsForOrder", { amount: formatMoney(unallocated), number: order.number })
                : t("staysAdvance", { amount: formatMoney(unallocated) })}
            </p>
          )}
        </section>
      )}

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{payment.createdBy ? t("madeBy", { name: payment.createdBy.name, date: made }) : t("madeOn", { date: made })}</span>
        {order && (
          <Link href={orderHref(order.id)} className="-my-3 inline-block py-3 font-medium text-primary underline-offset-4 hover:underline">
            {t("advanceForOrder", { number: order.number })}
          </Link>
        )}
      </p>

      <section className="grid grid-cols-1 gap-3">
        <h2 className="px-1 font-semibold">{t("history")}</h2>
        {history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {person && texts && <RemindPanel reminders={reminders} texts={texts} from="customer" problem={null} />}
    </div>
  );
}

function Row({ label, value }: { label: string; value: { toString(): string } }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        <MoneyText value={value} />
      </dd>
    </div>
  );
}
