import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ClipboardList, FileDown } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { LinkTabs } from "@/components/shared/link-tabs";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { DocumentView } from "@/features/documents/components/document-view";
import { ShareSection } from "@/features/documents/components/share-section";
import { quotationDocument } from "@/features/documents/document";
import { getSeller } from "@/features/documents/seller";
import { documentTotals } from "@/features/documents/lines";
import { docCompany } from "@/features/documents/queries";
import { docTax } from "@/features/documents/tax";
import { SubjectFollowUps } from "@/features/follow-ups/components/subject-follow-ups";
import { messageTexts } from "@/features/messages/queries";
import { OrderBadge } from "@/features/orders/components/order-badges";
import { orderHref } from "@/features/orders/list-url";
import { liveOrder } from "@/features/orders/status";
import { switchOffLinkAction } from "@/features/quotations/actions";
import { DeleteQuoteButton, QuoteActions } from "@/features/quotations/components/quote-actions";
import { QuoteBadge } from "@/features/quotations/components/quote-badge";
import { SendPanel } from "@/features/quotations/components/send-panel";
import { VersionSwitch } from "@/features/quotations/components/version-switch";
import { quoteHref, quotesHref, returnView } from "@/features/quotations/list-url";
import { currentVersion, getQuotation } from "@/features/quotations/queries";
import { SEND_PROBLEMS } from "@/features/quotations/send";
import { movesFrom, quotationState } from "@/features/quotations/status";
import { taxIsCurrent } from "@/features/quotations/tax-check";
import { movedToToday, redating } from "@/features/quotations/versions";
import { formatDate, formatDay, todayIST, toISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";
import { documentLinks } from "@/server/public-links";

const LANGUAGES = ["EN", "TA"] as const;

export default async function QuotationPage({ params, searchParams }: PageProps<"/quotes/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "quotations.view")) return <NoAccess />;
  const [{ id }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const t = await getTranslations();
  const canManage = can(user.role, "quotations.manage");
  const withFollowUps = can(user.role, "followUps.view");
  const tab = query.tab === "history" || !withFollowUps ? "history" : "followUps";

  const quotation = await getQuotation(db, id);
  if (!quotation) notFound();
  const [seller, company, links, texts, history] = await Promise.all([
    getSeller(db, user.companyId),
    docCompany(db, user.companyId),
    documentLinks(db, { kind: "quotation", id }),
    messageTexts(db, "QUOTATION_SEND"),
    tab === "history" ? entityHistory(db, "quotation", id, 30) : [],
  ]);

  const { number, customer, versions, currentRevision, enquiry } = quotation;
  const today = todayIST();
  const state = quotationState(quotation, today);
  const current = currentVersion(quotation);
  const version = versions.find((one) => String(one.revision) === query.v) ?? current;
  const deleted = customer.deletedAt !== null;
  const canChange = canManage && !deleted;
  const isDraft = quotation.status === "DRAFT";
  const list = returnView(query);
  const doc = quotationDocument(number, version, customer, seller);

  // One order at a time: while it lives, the quotation stays won (plans/07-orders.md, default 6).
  const order = liveOrder(quotation.orders);
  const moves = movesFrom(quotation).filter(
    (move) => (move !== "ORDER" || (!order && can(user.role, "orders.convertQuote"))) && (move !== "BACK" || !order),
  );
  const tax = docTax(customer, company);
  const newTotal = taxIsCurrent(current, tax) ? null : documentTotals(current.items, tax).totals.grandTotal.toFixed(2);

  const redateKind = isDraft ? redating(current, today) : null;
  const redate = redateKind && {
    validUntil: formatDate(movedToToday(current, today, company.quoteValidityDays).validUntil),
    must: redateKind === "must",
  };
  const made = formatDay(quotation.createdAt);
  const sent = version.sentAt && formatDay(version.sentAt);
  const pdfHref = (language: string) => `/api/quotes/${id}/pdf?lang=${language}&v=${version.revision}`;
  const canDelete =
    canManage &&
    movesFrom(quotation).includes("DELETE") &&
    (quotation.createdById === user.id || can(user.role, "quotations.deleteAny"));

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{number}</span>
            {currentRevision > 1 && (
              <span className="text-lg font-medium text-muted-foreground">
                {t("quotations.version", { version: currentRevision })}
              </span>
            )}
            <QuoteBadge state={state} />
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {can(user.role, "customers.view") ? (
              <Link href={`/customers/${customer.id}`} className="-my-2.5 py-2.5 font-medium text-foreground underline-offset-4 hover:underline">
                {customer.name}
              </Link>
            ) : (
              customer.name
            )}
            {deleted && <StatusBadge tone="grey">{t("quotations.deletedBadge")}</StatusBadge>}
            <span className="tabular-nums">{formatMoney(quotation.grandTotal)}</span>
          </span>
        }
        back={{ href: quotesHref(list), label: t("quotations.title") }}
        className="mb-0"
        actions={<ContactButtons contact={customer} callLabel={t("enquiries.call")} />}
      />

      {deleted && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">
          {t("quotations.customerDeletedBanner", { name: customer.name })}
        </p>
      )}

      {quotation.orders.length > 0 && can(user.role, "orders.view") && (
        <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10" aria-label={t("orders.title")}>
          {quotation.orders.map((one) => (
            <li key={one.id}>
              <Link
                href={orderHref(one.id)}
                className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
              >
                <ClipboardList className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 font-medium">{t("orders.ofQuotation", { number: one.number })}</span>
                <OrderBadge status={one.status} />
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(canChange || state === "LOST") && (
        <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <div className="grid gap-1">
            <h2 className="font-semibold">{t(`quotations.nextStep.${state}`)}</h2>
            {isDraft && currentRevision > 1 && (
              <p className="text-sm text-muted-foreground">
                {t("quotations.revisionWaiting", { version: currentRevision - 1 })}
              </p>
            )}
          </div>
          {quotation.lostReason && (
            <div className="grid gap-1 rounded-lg bg-red-50 px-3 py-2.5 text-red-900">
              <p className="font-medium">{t(`enquiries.lostReasons.${quotation.lostReason}`)}</p>
              {quotation.lostNote && <p className="text-sm wrap-anywhere whitespace-pre-line">{quotation.lostNote}</p>}
            </div>
          )}
          {canChange && (
            <QuoteActions
              id={id}
              revision={currentRevision}
              state={state}
              moves={moves}
              label={`${number} · ${customer.name}`}
              order={{
                today: toISODate(today),
                expiredOn: state === "EXPIRED" && current.validUntil ? formatDate(current.validUntil) : null,
                newTotal,
              }}
            />
          )}
        </section>
      )}

      <section className="grid grid-cols-1 gap-3">
        {versions.length > 1 && (
          <VersionSwitch id={id} versions={versions} shown={version.revision} current={currentRevision} list={list} tab={tab} />
        )}
        <DocumentView doc={doc} locale={locale} />
      </section>

      <ShareSection
        title={t(canManage ? "quotations.shareTitle" : "quotations.pdf")}
        links={links}
        language={current.language}
        canManage={canManage}
        sent={quotation.sentAt !== null}
        switchOff={switchOffLinkAction.bind(null, id)}
      >
        {LANGUAGES.map((language) => (
          <a key={language} href={pdfHref(language)} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
            <FileDown aria-hidden />
            {t("sending.pdfIn", { language: t(`languages.${language}`) })}
          </a>
        ))}
      </ShareSection>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>
          {quotation.createdBy
            ? t("quotations.madeBy", { name: quotation.createdBy.name, date: made })
            : t("quotations.madeOn", { date: made })}
        </span>
        {sent && <span>{t("quotations.sentOn", { date: sent })}</span>}
        {enquiry && !enquiry.deletedAt && can(user.role, "enquiries.manage") && (
          <Link href={`/enquiries/${enquiry.id}`} className="-my-3 inline-block py-3 font-medium text-primary underline-offset-4 hover:underline">
            {t("quotations.fromEnquiry")}
          </Link>
        )}
      </p>

      <section className="grid grid-cols-1 gap-3">
        <LinkTabs
          label={t("quotations.tabsLabel")}
          tabs={[
            ...(withFollowUps
              ? [
                  {
                    key: "followUps",
                    label: t("nav.followUps"),
                    href: quoteHref(id, { list, v: shownParam(version.revision, currentRevision) }),
                    active: tab === "followUps",
                  },
                ]
              : []),
            {
              key: "history",
              label: t("quotations.history"),
              href: quoteHref(id, { list, tab: "history", v: shownParam(version.revision, currentRevision) }),
              active: tab === "history",
            },
          ]}
        />
        {tab === "followUps" ? (
          <SubjectFollowUps
            ctx={ctx}
            subject={{ kind: "quotation", id, name: number, detail: customer.name }}
            deleted={deleted}
          />
        ) : history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("quotations.historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {canDelete && (
        <div className="flex justify-end border-t pt-4">
          <DeleteQuoteButton id={id} revision={currentRevision} number={number} listHref={quotesHref(list)} />
        </div>
      )}

      {canChange && (
        <SendPanel
          key={`${currentRevision}:${quotation.status}`}
          id={id}
          number={number}
          revision={currentRevision}
          isDraft={isDraft}
          customer={{ id: customer.id, name: customer.name }}
          phone={customer.whatsappPhone ?? customer.phone}
          language={current.language}
          texts={{ EN: texts.EN.text, TA: texts.TA.text }}
          links={{ EN: links.EN.url, TA: links.TA.url }}
          values={{
            customer_name: customer.contactPerson ?? customer.name,
            number,
            amount: formatMoney(current.grandTotal),
            company_name: seller.name,
          }}
          validUntil={current.validUntil ? formatDate(current.validUntil) : ""}
          redate={redate}
          problem={SEND_PROBLEMS.find((code) => code === query.problem) ?? null}
        />
      )}
    </div>
  );
}

/** The current version needs no `v` in the address. */
const shownParam = (shown: number, current: number) => (shown === current ? undefined : shown);
