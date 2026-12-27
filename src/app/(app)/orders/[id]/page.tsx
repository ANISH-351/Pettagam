import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText } from "@/components/shared/text-formats";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { DocumentLines } from "@/features/documents/components/document-lines";
import { documentAmounts } from "@/features/documents/document";
import { docCompany, lastRates } from "@/features/documents/queries";
import { OrderBilling } from "@/features/invoices/components/order-billing";
import { orderInvoices } from "@/features/invoices/queries";
import { OrderActions, ReopenOrderButton } from "@/features/orders/components/order-actions";
import { OrderBadges } from "@/features/orders/components/order-badges";
import { OrderSteps } from "@/features/orders/components/order-steps";
import { RatesBox } from "@/features/orders/components/rates-box";
import { WorkList } from "@/features/orders/components/work-list";
import { withoutPrices } from "@/features/orders/history";
import { orderLabel } from "@/features/orders/label";
import { ordersHref, returnView } from "@/features/orders/list-url";
import { getOrder, orderPrices } from "@/features/orders/queries";
import { daysLate, isOpen } from "@/features/orders/status";
import { advanceOf } from "@/features/payments/advance";
import { AdvanceBox } from "@/features/payments/components/advance-box";
import { forAdvance } from "@/features/cheques/queries";
import { orderReceipts } from "@/features/payments/queries";
import { quoteHref } from "@/features/quotations/list-url";
import { daysBetween, formatDay, formatWithWeekday, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";

export default async function OrderPage({ params, searchParams }: PageProps<"/orders/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "orders.view")) return <NoAccess />;
  const [{ id }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const t = await getTranslations();
  const order = await getOrder(db, id);
  if (!order) notFound();

  // The Supervisor's page is made without ever reading a price.
  const prices = can(user.role, "orders.viewPrices") ? await orderPrices(db, id) : null;
  const cancelled = order.status === "CANCELLED";
  const toCheck = prices !== null && prices.ratesToCheck && !cancelled;
  const checking = toCheck && can(user.role, "orders.checkRates");
  const canPay = can(user.role, "payments.manage") && order.customer.deletedAt === null;
  const [company, receipts, entries, last, invoices, cheques] = await Promise.all([
    prices ? docCompany(db, user.companyId) : null,
    can(user.role, "payments.view") ? orderReceipts(db, id) : null,
    entityHistory(db, "order", id, 30),
    checking ? lastRates(db, order.customerId) : {},
    can(user.role, "invoices.view") ? orderInvoices(db, id) : null,
    canPay && !cancelled ? forAdvance(db, order.customerId, todayIST()) : null,
  ]);

  const { number, customer, deliveryDate, quotation } = order;
  const today = todayIST();
  const label = orderLabel(order);
  const deleted = customer.deletedAt !== null;
  const canManage = can(user.role, "orders.manage") && !deleted;
  const canCancel = can(user.role, "orders.cancel") && !deleted;
  const withCustomer = can(user.role, "customers.view");
  const history = prices ? entries : withoutPrices(entries);
  const received = prices && advanceOf(prices.grandTotal, prices.advances).received;
  const late = daysLate(order, today);
  const billed = invoices?.some((invoice) => invoice.status === "ISSUED") ?? false;
  const daysLeft = deliveryDate ? daysBetween(today, deliveryDate) : null;
  const made = formatDay(order.createdAt);

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{number}</span>
            <OrderBadges order={order} ratesToCheck={toCheck} today={today} />
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            {withCustomer ? (
              <Link href={`/customers/${customer.id}`} className="-my-2.5 py-2.5 font-medium text-foreground underline-offset-4 hover:underline">
                {customer.name}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{[customer.name, customer.city].filter(Boolean).join(" · ")}</span>
            )}
            {deleted && <StatusBadge tone="grey">{t("orders.deletedBadge")}</StatusBadge>}
            {prices && <span className="tabular-nums">{formatMoney(prices.grandTotal)}</span>}
          </span>
        }
        back={{ href: ordersHref(returnView(query)), label: t("orders.title") }}
        className="mb-0"
        actions={
          prices &&
          withCustomer && (
            <ContactButtons contact={prices.customer} callLabel={t("customers.call")} whatsappLabel={t("customers.whatsapp")} />
          )
        }
      />

      {deleted && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">
          {t("orders.customerDeletedBanner", { name: customer.name })}
        </p>
      )}

      {cancelled ? (
        <section className="grid gap-3 rounded-xl bg-slate-100 p-4 text-slate-800 ring-1 ring-slate-500/20 sm:p-5">
          <div className="grid gap-1">
            <h2 className="font-semibold">{t("orders.isCancelled")}</h2>
            {order.cancelReason && <p className="wrap-anywhere whitespace-pre-line">{order.cancelReason}</p>}
          </div>
          {canCancel && <ReopenOrderButton id={id} />}
        </section>
      ) : (
        <section className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <OrderSteps status={order.status} />
          {deliveryDate && (
            <p className={cn("flex flex-wrap items-baseline gap-x-2", late > 0 && "text-red-700")}>
              <span className={cn("text-sm", late === 0 && "text-muted-foreground")}>{t("orders.deliveryDate")}</span>
              <span className="text-lg font-semibold tabular-nums">{formatWithWeekday(deliveryDate, (key) => t(`common.${key}`))}</span>
              {isOpen(order.status) && daysLeft !== null && (
                <span className="text-sm font-medium">
                  {late > 0 ? t("orders.late", { days: late }) : t("orders.dueIn", { days: daysLeft })}
                </span>
              )}
            </p>
          )}
          {canManage && (
            <OrderActions
              id={id}
              status={order.status}
              label={label}
              canCancel={canCancel && isOpen(order.status) && !billed}
              cancelNotes={[
                ...(received && !received.isZero()
                  ? [t("orders.cancelAdvance", { amount: formatMoney(received), name: customer.name })]
                  : []),
                ...(quotation && canCancel ? [t("orders.cancelQuotation", { number: quotation.number })] : []),
              ]}
            />
          )}
        </section>
      )}

      {toCheck &&
        (checking ? (
          <RatesBox order={order} prices={prices} last={last} />
        ) : (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-600/30">{t("orders.ratesOpen")}</p>
        ))}

      {order.notes && (
        <section className="grid gap-1 rounded-xl bg-secondary p-4 text-secondary-foreground sm:p-5">
          <h2 className="font-semibold">{t("orders.notes")}</h2>
          <p className="wrap-anywhere whitespace-pre-line">{order.notes}</p>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <h2 className="font-semibold">{t("documents.items")}</h2>
        {prices && company ? (
          <DocumentLines doc={documentAmounts(prices.items, prices, company.withGst)} locale={locale} />
        ) : (
          <WorkList items={order.items} />
        )}
      </section>

      {invoices && !(cancelled && invoices.length === 0) && (
        <OrderBilling
          order={order}
          invoices={invoices}
          canMake={can(user.role, "invoices.manage") && !deleted && !cancelled}
          ratesToCheck={toCheck}
          canCancelOrder={canCancel && isOpen(order.status)}
          today={today}
        />
      )}

      {prices && !(cancelled && received?.isZero() && !receipts?.length) && (
        <AdvanceBox
          order={{ id, cancelled }}
          label={label}
          total={prices.grandTotal}
          advances={prices.advances}
          receipts={receipts}
          canManage={canPay}
          cheques={cheques}
          today={today}
        />
      )}

      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm *:flex *:flex-wrap *:gap-x-1.5">
        <div>
          <dt className="text-muted-foreground">{t("orders.orderDate")}</dt>
          <dd>
            <DateText value={order.orderDate} />
          </dd>
        </div>
        {order.buyerPoNumber && (
          <div>
            <dt className="text-muted-foreground">{t("orders.poNumber")}</dt>
            <dd className="wrap-anywhere">{order.buyerPoNumber}</dd>
          </div>
        )}
        {quotation && (
          <div>
            <dt className="text-muted-foreground">{t("orders.fromQuotation")}</dt>
            <dd>
              {can(user.role, "quotations.view") ? (
                <Link href={quoteHref(quotation.id)} className="-my-3 inline-block py-3 font-medium text-primary underline-offset-4 hover:underline">
                  {quotation.number}
                </Link>
              ) : (
                quotation.number
              )}
            </dd>
          </div>
        )}
        <div className="text-muted-foreground">
          <dt className="sr-only">{t("orders.madeLabel")}</dt>
          <dd>
            {order.createdBy
              ? t("orders.madeBy", { name: order.createdBy.name, date: made })
              : t("orders.madeOn", { date: made })}
          </dd>
        </div>
      </dl>

      <section className="grid grid-cols-1 gap-3">
        <h2 className="px-1 font-semibold">{t("orders.history")}</h2>
        {history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("orders.historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>
    </div>
  );
}
