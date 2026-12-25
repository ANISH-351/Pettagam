import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ClipboardList,
  ClipboardPlus,
  FilePlus2,
  FileText,
  History,
  IndianRupee,
  MessageSquarePlus,
  Pencil,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { LinkTabs, type LinkTab } from "@/components/shared/link-tabs";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyText, PhoneLink } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { DeleteCustomerButton, RestoreCustomerButton } from "@/features/customers/components/delete-restore";
import { TagList } from "@/features/customers/components/tag-list";
import { customerDefaults, getCustomer } from "@/features/customers/queries";
import { editScope } from "@/features/customers/scope";
import { ShareSection } from "@/features/documents/components/share-section";
import { EnquiryList } from "@/features/enquiries/components/enquiry-list";
import { AddEnquiryButton, AddEnquiryPanel } from "@/features/enquiries/components/enquiry-panels";
import { customerEnquiries, lastSource } from "@/features/enquiries/queries";
import { SubjectFollowUps } from "@/features/follow-ups/components/subject-follow-ups";
import { InvoiceList } from "@/features/invoices/components/invoice-list";
import { newInvoiceHref, oldDuesHref } from "@/features/invoices/list-url";
import { billedThisYear, customerInvoices, owedBy } from "@/features/invoices/queries";
import { switchOffStatementAction } from "@/features/money/actions";
import { RemindButton, RemindPanel } from "@/features/money/components/remind-panel";
import { remindersFor, reminderTexts } from "@/features/money/remind";
import { REMIND_PROBLEMS } from "@/features/money/reminder";
import { OrderList } from "@/features/orders/components/order-list";
import { newOrderHref, orderHref } from "@/features/orders/list-url";
import { customerOrders, lastOrder } from "@/features/orders/queries";
import { PaymentList } from "@/features/payments/components/payment-list";
import { UseAdvance } from "@/features/payments/components/receipt-actions";
import { newPaymentHref } from "@/features/payments/list-url";
import { customerPayments, heldFor } from "@/features/payments/queries";
import { QuoteList } from "@/features/quotations/components/quote-list";
import { newQuoteHref } from "@/features/quotations/list-url";
import { customerQuotations } from "@/features/quotations/queries";
import { formatDate, formatDay, todayIST } from "@/lib/dates";
import { formatMoney, toDec } from "@/lib/money";
import { can } from "@/lib/permissions";
import { isStateCode } from "@/lib/states";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";
import { documentLinks } from "@/server/public-links";

export default async function CustomerPage({ params, searchParams }: PageProps<"/customers/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "customers.view")) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations();
  const withEnquiries = can(user.role, "enquiries.manage");
  const withQuotations = can(user.role, "quotations.view");
  const withFollowUps = can(user.role, "followUps.view");
  const shownTabs = {
    enquiries: withEnquiries,
    quotations: withQuotations,
    orders: can(user.role, "orders.viewPrices"),
    invoices: can(user.role, "invoices.view"),
    payments: can(user.role, "payments.view"),
    followUps: withFollowUps,
    history: true,
  };
  const tab = (Object.keys(shownTabs) as (keyof typeof shownTabs)[]).find((key) => key === query.tab && shownTabs[key]) ?? "history";

  const today = todayIST();
  const withMoney = can(user.role, "payments.view");
  const [customer, defaults, history, enquiries, source, quotations, orders, newest, invoices, owed, billed, payments, held, statement] = await Promise.all([
    getCustomer(db, id),
    customerDefaults(db, user.companyId),
    tab === "history" ? entityHistory(db, "customer", id, 20) : [],
    tab === "enquiries" ? customerEnquiries(db, id) : [],
    tab === "enquiries" ? lastSource() : "",
    tab === "quotations" ? customerQuotations(db, id) : [],
    tab === "orders" ? customerOrders(db, id) : [],
    lastOrder(db, id),
    tab === "invoices" ? customerInvoices(db, id) : [],
    can(user.role, "customers.viewOutstanding") ? owedBy(db, id, today) : null,
    can(user.role, "invoices.view") ? billedThisYear(db, id, today) : null,
    tab === "payments" ? customerPayments(db, id) : [],
    withMoney ? heldFor(db, id) : null,
    tab === "payments" ? documentLinks(db, { kind: "statement", id }) : null,
  ]);
  if (!customer) notFound();
  const deleted = customer.deletedAt !== null;
  const canPay = can(user.role, "payments.manage") && !deleted;
  const owes = owed !== null && !owed.total.isZero();
  const [reminders, texts] = canPay && owes ? await Promise.all([remindersFor(ctx, [customer]), reminderTexts(db)]) : [[], null];
  const advance = held && toDec(held.free).plus(held.forOrders);
  const canEdit = !deleted && editScope(user.role) !== null;
  const isOwner = can(user.role, "customers.delete");

  const notGiven = <span className="text-muted-foreground">{t("customers.notGiven")}</span>;
  const place = [customer.address, [customer.city, customer.pincode].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join("\n");
  const details: { key: string; label: string; value: React.ReactNode }[] = [
    { key: "phone", label: t("customers.phone"), value: customer.phone ? <PhoneLink phone={customer.phone} /> : notGiven },
    ...(customer.whatsappPhone
      ? [{ key: "whatsapp", label: t("customers.whatsappPhone"), value: <PhoneLink phone={customer.whatsappPhone} /> }]
      : []),
    { key: "contactPerson", label: t("customers.contactPerson"), value: customer.contactPerson ?? notGiven },
    {
      key: "email",
      label: t("customers.email"),
      value: customer.email ? (
        <a href={`mailto:${customer.email}`} className="break-all underline-offset-4 hover:underline">
          {customer.email}
        </a>
      ) : (
        notGiven
      ),
    },
    {
      key: "gstin",
      label: t("customers.gstin"),
      value: customer.gstin ? <span className="tabular-nums">{customer.gstin}</span> : notGiven,
    },
    {
      key: "state",
      label: t("customers.state"),
      value: isStateCode(customer.stateCode) ? t(`states.${customer.stateCode}`) : notGiven,
    },
    { key: "address", label: t("customers.address"), value: place ? <span className="whitespace-pre-line">{place}</span> : notGiven },
  ];

  const added = formatDay(customer.createdAt);
  const addedLine = customer.importBatchId
    ? t("customers.addedByImport", { date: added })
    : customer.createdBy
      ? t("customers.addedBy", { name: customer.createdBy.name, date: added })
      : t("customers.addedOn", { date: added });

  // Each tab shows only to roles that may see that kind of record.
  const tabs: LinkTab[] = [
    { key: "history", label: t("customers.tabs.history"), href: `/customers/${customer.id}`, active: tab === "history" },
    ...(["enquiries", "quotations", "orders", "invoices", "payments", "followUps"] as const)
      .filter((key) => shownTabs[key])
      .map((key) => ({
        key,
        label: t(`customers.tabs.${key}`),
        href: `/customers/${customer.id}?tab=${key}`,
        active: tab === key,
      })),
  ];

  const addQuotation = (className?: string) =>
    !deleted &&
    can(user.role, "quotations.manage") && (
      <Link
        href={newQuoteHref({ customerId: customer.id })}
        className={buttonVariants({ variant: "outline", className })}
      >
        <FilePlus2 aria-hidden />
        {t("quotations.add")}
      </Link>
    );

  const addOrder = (className?: string) =>
    !deleted &&
    can(user.role, "orders.manage") && (
      <Link href={newOrderHref(customer.id)} className={buttonVariants({ variant: "outline", className })}>
        <ClipboardPlus aria-hidden />
        {t("orders.add")}
      </Link>
    );

  const addInvoice = !deleted && can(user.role, "invoices.manage") && (
    <div className="flex flex-wrap gap-2">
      <Link href={newInvoiceHref({ customer: customer.id })} className={buttonVariants({ variant: "outline" })}>
        <FilePlus2 aria-hidden />
        {t("invoices.add")}
      </Link>
      <Link href={oldDuesHref(customer.id)} className={buttonVariants({ variant: "outline" })}>
        <History aria-hidden />
        {t("invoices.oldDues")}
      </Link>
    </div>
  );

  const recordPayment = canPay && (
    <Link href={newPaymentHref({ customer: customer.id })} className={buttonVariants({ variant: owes ? "default" : "outline" })}>
      <IndianRupee aria-hidden />
      {t("payments.recordPayment")}
    </Link>
  );

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {customer.name}
            {deleted && <StatusBadge tone="grey">{t("customers.deletedBadge")}</StatusBadge>}
          </span>
        }
        description={
          (customer.contactPerson || customer.city || newest) && (
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              {[customer.contactPerson, customer.city, newest && ""].filter((part) => part !== null).join(" · ")}
              {newest && (
                <Link href={orderHref(newest.id)} className="-my-2.5 py-2.5 font-medium text-primary underline-offset-4 hover:underline">
                  {t("customers.lastOrder", { date: formatDate(newest.orderDate) })}
                </Link>
              )}
            </span>
          )
        }
        back={{ href: "/customers", label: t("customers.title") }}
        className="mb-0"
        actions={
          <>
            <ContactButtons contact={customer} callLabel={t("customers.call")} whatsappLabel={t("customers.whatsapp")} />
            {canEdit && (
              <Link href={`/customers/${customer.id}/edit`} className={buttonVariants({ variant: "outline" })}>
                <Pencil aria-hidden />
                {t("common.edit")}
              </Link>
            )}
          </>
        }
      />

      {deleted && customer.deletedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">
          <p>{t("customers.deletedBanner", { date: formatDay(customer.deletedAt) })}</p>
          {isOwner && <RestoreCustomerButton id={customer.id} />}
        </div>
      )}

      {owed && (owes || (billed && !billed.isZero()) || (advance && !advance.isZero())) && (
        <section className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t("invoices.toReceiveLabel")}</dt>
              <dd className={cn("text-xl font-semibold", !owed.overdue.isZero() && "text-red-700")}>
                <MoneyText value={owed.total} />
              </dd>
              {!owed.overdue.isZero() && (
                <dd className="text-sm text-red-700 tabular-nums">{t("invoices.overdueAmount", { amount: formatMoney(owed.overdue) })}</dd>
              )}
            </div>
            {billed && (
              <div>
                <dt className="text-sm text-muted-foreground">{t("invoices.billedThisYear")}</dt>
                <dd className="text-xl font-semibold">
                  <MoneyText value={billed} />
                </dd>
              </div>
            )}
            {held && advance && !advance.isZero() && (
              <div>
                <dt className="text-sm text-muted-foreground">{t("money.advanceLabel")}</dt>
                <dd className="text-xl font-semibold">
                  <MoneyText value={advance} />
                </dd>
                {held.orders.length > 0 && (
                  <dd className="text-sm text-muted-foreground tabular-nums">
                    {t("payments.advanceForOrders", { amount: formatMoney(held.forOrders), orders: held.orders.join(", ") })}
                  </dd>
                )}
              </div>
            )}
          </dl>
          {canPay && (
            <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
              {recordPayment}
              {owes && <RemindButton customer={customer} />}
              {owes && held && !toDec(held.free).isZero() && <UseAdvance customerId={customer.id} amount={held.free} />}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-xl bg-card ring-1 ring-foreground/10">
          <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("customers.details")}</h2>
          <dl className="divide-y">
            {details.map((row) => (
              <div key={row.key} className="grid gap-0.5 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-3 sm:px-5">
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="min-w-0 wrap-anywhere">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid content-start gap-5">
          <section className="rounded-xl bg-card ring-1 ring-foreground/10">
            <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("customers.creditSection")}</h2>
            <dl className="divide-y">
              <div className="grid gap-0.5 px-4 py-3 sm:px-5">
                <dt className="text-sm text-muted-foreground">{t("activity.fields.creditLimit")}</dt>
                <dd>{customer.creditLimit ? <MoneyText value={customer.creditLimit} /> : t("customers.noLimit")}</dd>
              </div>
              <div className="grid gap-0.5 px-4 py-3 sm:px-5">
                <dt className="text-sm text-muted-foreground">{t("customers.creditDays")}</dt>
                <dd>
                  {customer.creditDays === null
                    ? t("customers.companyDefaultDays", { days: defaults.creditDays })
                    : t("customers.days", { days: customer.creditDays })}
                </dd>
              </div>
            </dl>
          </section>

          {(customer.tags.length > 0 || customer.notes) && (
            <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
              {customer.tags.length > 0 && (
                <div className="grid gap-1.5">
                  <h2 className="text-sm text-muted-foreground">{t("customers.tags")}</h2>
                  <TagList tags={customer.tags} />
                </div>
              )}
              {customer.notes && (
                <div className="grid gap-1">
                  <h2 className="text-sm text-muted-foreground">{t("customers.notes")}</h2>
                  <p className="break-words whitespace-pre-line">{customer.notes}</p>
                </div>
              )}
            </section>
          )}

          <p className="text-sm text-muted-foreground">{addedLine}</p>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-3">
        <LinkTabs label={t("customers.tabsLabel")} tabs={tabs} />
        {tab === "enquiries" ? (
          enquiries.length === 0 ? (
            <EmptyState
              icon={MessageSquarePlus}
              title={t("enquiries.emptyOfCustomer")}
              action={!deleted && <AddEnquiryButton variant="outline" />}
            />
          ) : (
            <>
              {!deleted && <AddEnquiryButton variant="outline" className="justify-self-start" />}
              <EnquiryList rows={enquiries} ofCustomer />
            </>
          )
        ) : tab === "quotations" ? (
          quotations.length === 0 ? (
            <EmptyState icon={FileText} title={t("quotations.emptyOfCustomer")} action={addQuotation()} />
          ) : (
            <>
              {addQuotation("justify-self-start")}
              <QuoteList rows={quotations} today={today} ofSubject />
            </>
          )
        ) : tab === "orders" ? (
          orders.length === 0 ? (
            <EmptyState icon={ClipboardList} title={t("orders.emptyOfCustomer")} action={addOrder()} />
          ) : (
            <>
              {addOrder("justify-self-start")}
              <OrderList rows={orders} today={today} prices ofCustomer />
            </>
          )
        ) : tab === "invoices" ? (
          invoices.length === 0 ? (
            <EmptyState icon={ReceiptText} title={t("invoices.emptyOfCustomer")} action={addInvoice} />
          ) : (
            <>
              {addInvoice}
              <InvoiceList rows={invoices} today={today} ofCustomer />
            </>
          )
        ) : tab === "payments" ? (
          <>
            {payments.length === 0 ? (
              <EmptyState icon={Wallet} title={t("payments.emptyOfCustomer")} action={recordPayment} />
            ) : (
              <PaymentList rows={payments} ofCustomer />
            )}
            {statement?.sent && (
              <ShareSection
                title={t("money.linkTitle")}
                links={statement}
                language={defaults.docLanguage}
                canManage={canPay}
                sent
                switchOff={switchOffStatementAction.bind(null, id)}
              />
            )}
          </>
        ) : tab === "followUps" ? (
          <SubjectFollowUps
            ctx={ctx}
            subject={{ kind: "customer", id: customer.id, name: customer.name, detail: customer.city }}
            deleted={deleted}
          />
        ) : history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("customers.historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {texts && (
        <RemindPanel
          reminders={reminders}
          texts={texts}
          from="customer"
          problem={REMIND_PROBLEMS.find((code) => code === query.remindProblem) ?? null}
        />
      )}

      {tab === "enquiries" && !deleted && (
        <AddEnquiryPanel
          saved={{
            name: customer.name,
            phone: customer.phone ?? "",
            requirement: "",
            source,
            customerId: "",
            assignedToId: "",
          }}
          forCustomer={{ id: customer.id, name: customer.name, city: customer.city }}
          canRestore={isOwner}
        />
      )}

      {isOwner && !deleted && (
        <div className="flex justify-end border-t pt-4">
          <DeleteCustomerButton id={customer.id} name={customer.name} />
        </div>
      )}
    </div>
  );
}
