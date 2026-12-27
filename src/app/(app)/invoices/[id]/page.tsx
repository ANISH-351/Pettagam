import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyPlus, IndianRupee, Pencil, TriangleAlert } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { DocumentView } from "@/features/documents/components/document-view";
import { ShareSection } from "@/features/documents/components/share-section";
import { getSeller } from "@/features/documents/seller";
import { switchOffInvoiceLinkAction } from "@/features/invoices/actions";
import {
  CancelInvoiceButton,
  InvoicePanels,
  MarkGivenButton,
  PrintInvoiceButton,
  SendInvoiceButton,
} from "@/features/invoices/components/invoice-actions";
import { InvoiceBadge } from "@/features/invoices/components/invoice-badge";
import { PaidBox } from "@/features/invoices/components/paid-box";
import { copiesFor, invoiceDocument, isOutdated, warningsBefore } from "@/features/invoices/document";
import { invoiceLabel } from "@/features/invoices/label";
import { invoicesHref, newInvoiceHref, oldDuesHref, returnView } from "@/features/invoices/list-url";
import { getInvoice } from "@/features/invoices/queries";
import { SEND_PROBLEMS } from "@/features/invoices/send";
import { byCheque, canChange, daysOverdue, deductedBy, fromEarlierMonth } from "@/features/invoices/status";
import { messageTexts } from "@/features/messages/queries";
import { buyerHas } from "@/features/money/ageing";
import { RemindButton, RemindPanel } from "@/features/money/components/remind-panel";
import { remindersFor, reminderTexts } from "@/features/money/remind";
import { REMIND_PROBLEMS } from "@/features/money/reminder";
import { orderHref } from "@/features/orders/list-url";
import { newPaymentHref } from "@/features/payments/list-url";
import { formatDate, formatDay, todayIST } from "@/lib/dates";
import { formatMoney, toDec } from "@/lib/money";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";
import { documentLinks } from "@/server/public-links";

export default async function InvoicePage({ params, searchParams }: PageProps<"/invoices/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "invoices.view")) return <NoAccess />;
  const [{ id }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const t = await getTranslations();
  const invoice = await getInvoice(db, id);
  if (!invoice) notFound();
  const [company, links, texts, history] = await Promise.all([
    getSeller(db, user.companyId),
    documentLinks(db, { kind: "invoice", id }),
    messageTexts(db, "INVOICE_SEND"),
    entityHistory(db, "invoice", id, 30),
  ]);

  const { number, customer, order, givenAt } = invoice;
  const today = todayIST();
  const label = invoiceLabel(invoice);
  const isOldBill = invoice.kind === "OPENING_BALANCE";
  const cancelled = invoice.status === "CANCELLED";
  const deleted = customer.deletedAt !== null;
  const isManager = can(user.role, "invoices.manage");
  const canManage = isManager && !deleted;
  // TDS or a discount belongs to this one bill: first the receipt has to go (plans/09-payments.md, default 10).
  const deduction = deductedBy(invoice);
  const mayChange = canManage && canChange(invoice) && !deduction;
  const canCancel = can(user.role, "invoices.cancel") && !cancelled;
  const paid = toDec(invoice.amountPaid);
  const onCheque = byCheque(invoice);
  const late = daysOverdue(invoice, today) > 0;
  const mayPay = can(user.role, "payments.manage") && !deleted && !cancelled && !toDec(invoice.balanceDue).isZero();
  const made = formatDay(invoice.createdAt);
  // An invoice the buyer doesn't have yet is sent, not reminded of.
  const mayRemind = mayPay && buyerHas(invoice);
  const [reminders, reminder] = mayRemind ? await Promise.all([remindersFor(ctx, [customer], id), reminderTexts(db)]) : [[], null];

  const open = mayChange && !isOldBill;
  const warnings = open ? warningsBefore(invoice, customer, company.gstin !== null) : null;
  const outdated = open && isOutdated(invoice, customer, company);

  const cancelButton = canCancel && (
    <CancelInvoiceButton
      id={id}
      label={label}
      isOldBill={isOldBill}
      receipt={deduction}
      notes={[
        ...(!isOldBill && fromEarlierMonth(invoice.invoiceDate, today) ? [t("invoices.cancelFiled")] : []),
        ...(paid.isZero() ? [] : [t("invoices.cancelAdvance", { amount: formatMoney(paid), name: customer.name })]),
      ]}
    />
  );

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="wrap-anywhere">{number}</span>
            <InvoiceBadge invoice={invoice} today={today} />
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/customers/${customer.id}`} className="-my-2.5 py-2.5 font-medium text-foreground underline-offset-4 hover:underline">
              {customer.name}
            </Link>
            {deleted && <StatusBadge tone="grey">{t("invoices.deletedBadge")}</StatusBadge>}
            <span className="tabular-nums">{formatMoney(invoice.grandTotal)}</span>
          </span>
        }
        back={{ href: invoicesHref(returnView(query)), label: t("invoices.title") }}
        className="mb-0"
        actions={<ContactButtons contact={customer} callLabel={t("customers.call")} whatsappLabel={t("customers.whatsapp")} />}
      />

      {deleted && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">{t("invoices.problems.customerDeleted")}</p>
      )}

      {cancelled ? (
        <section className="grid justify-items-start gap-3 rounded-xl bg-slate-100 p-4 text-slate-800 ring-1 ring-slate-500/20 sm:p-5">
          <div className="grid gap-1">
            <h2 className="font-semibold">{t(isOldBill ? "invoices.oldIsCancelled" : "invoices.isCancelled")}</h2>
            {invoice.cancelReason && <p className="wrap-anywhere whitespace-pre-line">{invoice.cancelReason}</p>}
          </div>
          {!isOldBill && (
            <div className="flex flex-wrap gap-2">
              {canManage && (
                <Link href={newInvoiceHref({ again: id })} className={buttonVariants({ variant: "outline" })}>
                  <CopyPlus aria-hidden />
                  {t("invoices.makeAgain")}
                </Link>
              )}
              {isManager && <PrintInvoiceButton />}
            </div>
          )}
        </section>
      ) : (
        <section className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <div className={cn(late && "text-red-700")}>
            <p className="text-lg font-semibold tabular-nums">
              {toDec(invoice.balanceDue).isZero()
                ? t(onCheque.isZero() ? "invoices.allPaid" : "invoices.chequePending")
                : t("invoices.toReceive", { amount: formatMoney(invoice.balanceDue) })}
            </p>
            {!toDec(invoice.balanceDue).isZero() && (
              <p className={cn("text-sm", !late && "text-muted-foreground")}>
                {late
                  ? t("invoices.wasDue", { date: formatDate(invoice.dueDate) })
                  : t("invoices.dueBy", { date: formatDate(invoice.dueDate) })}
              </p>
            )}
            {!onCheque.isZero() && (
              <p className="text-sm text-muted-foreground tabular-nums">{t("invoices.byCheque", { amount: formatMoney(onCheque) })}</p>
            )}
          </div>

          {warnings && (warnings.noHsn.length > 0 || warnings.noAddress || outdated) && (
            <ul className="grid gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
              {warnings.noHsn.length > 0 && <Warning>{t("invoices.warnHsn", { items: warnings.noHsn.join(", ") })}</Warning>}
              {warnings.noAddress && <Warning>{t("invoices.warnAddress")}</Warning>}
              {outdated && <Warning>{t("invoices.warnOutdated")}</Warning>}
            </ul>
          )}
          {open && <p className="text-sm text-muted-foreground">{t("invoices.checkIt")}</p>}

          <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
            {mayPay && (
              <Link href={newPaymentHref({ invoice: id })} className={buttonVariants({ variant: givenAt || isOldBill ? "default" : "outline" })}>
                <IndianRupee aria-hidden />
                {t("payments.recordPayment")}
              </Link>
            )}
            {mayRemind && <RemindButton customer={customer} />}
            {isManager && !isOldBill && (
              <>
                {canManage && <SendInvoiceButton again={links.sent} />}
                <PrintInvoiceButton />
                {canManage && !givenAt && <MarkGivenButton id={id} stamp={invoice.updatedAt.toISOString()} />}
              </>
            )}
            {mayChange && (
              <Link
                href={isOldBill ? `${oldDuesHref(customer.id)}?change=${id}` : `/invoices/${id}/edit`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Pencil aria-hidden />
                {t("invoices.change")}
              </Link>
            )}
            {cancelButton}
          </div>
        </section>
      )}

      {isOldBill ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10 *:flex *:flex-wrap *:gap-x-1.5 sm:p-5">
          <div>
            <dt className="text-muted-foreground">{t("invoices.billDate")}</dt>
            <dd>
              <DateText value={invoice.invoiceDate} />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("invoices.dueDate")}</dt>
            <dd>
              <DateText value={invoice.dueDate} />
            </dd>
          </div>
          <p className="text-muted-foreground">{t("invoices.oldBillText")}</p>
        </dl>
      ) : (
        <DocumentView doc={invoiceDocument(invoice, company)} locale={locale} />
      )}

      {!cancelled && <PaidBox invoice={invoice} canOpen={can(user.role, "payments.view")} />}

      {givenAt && isManager && (
        <ShareSection
          title={t("invoices.shareTitle")}
          links={links}
          language={invoice.language}
          canManage
          sent={links.sent}
          switchOff={switchOffInvoiceLinkAction.bind(null, id)}
        />
      )}

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>
          {invoice.createdBy
            ? t("invoices.madeBy", { name: invoice.createdBy.name, date: made })
            : t("invoices.madeOn", { date: made })}
        </span>
        {givenAt && <span>{t("invoices.givenOn", { date: formatDay(givenAt) })}</span>}
        {order && (
          <Link href={orderHref(order.id)} className="-my-3 inline-block py-3 font-medium text-primary underline-offset-4 hover:underline">
            {t("invoices.fromOrder", { number: order.number })}
          </Link>
        )}
      </p>

      <section className="grid grid-cols-1 gap-3">
        <h2 className="px-1 font-semibold">{t("invoices.history")}</h2>
        {history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("invoices.historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {reminder && (
        <RemindPanel
          reminders={reminders}
          texts={reminder}
          from="invoice"
          problem={REMIND_PROBLEMS.find((code) => code === query.remindProblem) ?? null}
        />
      )}
      {isManager && !isOldBill && (
        <InvoicePanels
          key={`${givenAt?.getTime()}:${invoice.status}`}
          id={id}
          stamp={invoice.updatedAt.toISOString()}
          number={number}
          given={givenAt !== null || cancelled}
          customer={{ id: customer.id, name: customer.name }}
          phone={customer.whatsappPhone ?? customer.phone}
          language={invoice.language}
          texts={{ EN: texts.EN.text, TA: texts.TA.text }}
          links={{ EN: links.EN.url, TA: links.TA.url }}
          values={{
            customer_name: customer.contactPerson ?? customer.name,
            number,
            amount: formatMoney(invoice.grandTotal),
            balance: formatMoney(invoice.balanceDue),
            due_date: formatDate(invoice.dueDate),
            company_name: company.name,
          }}
          copies={copiesFor(invoice.items, true).length}
          problem={SEND_PROBLEMS.find((code) => code === query.problem) ?? null}
        />
      )}
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </li>
  );
}
