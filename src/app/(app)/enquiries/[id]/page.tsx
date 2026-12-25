import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, FilePlus2, PartyPopper, UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/shared/contact-buttons";
import { LinkTabs } from "@/components/shared/link-tabs";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { PhoneLink } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { DeleteEnquiryButton, RestoreEnquiryButton } from "@/features/enquiries/components/delete-restore";
import { EditEnquiryButton, EditEnquiryPanel } from "@/features/enquiries/components/enquiry-panels";
import { EnquiryAge, EnquiryStatusBadge } from "@/features/enquiries/components/enquiry-status";
import { StatusActions } from "@/features/enquiries/components/status-actions";
import { SubjectFollowUps } from "@/features/follow-ups/components/subject-follow-ups";
import { contactOf } from "@/features/enquiries/contact";
import { enquiriesHref, enquiryHref, returnView } from "@/features/enquiries/list-url";
import { enquiryStaff, getEnquiry } from "@/features/enquiries/queries";
import { QuoteList } from "@/features/quotations/components/quote-list";
import { newQuoteHref, quoteHref } from "@/features/quotations/list-url";
import { enquiryQuotations } from "@/features/quotations/queries";
import { decidingQuotation } from "@/features/quotations/status";
import { formatDay, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function EnquiryPage({ params, searchParams }: PageProps<"/enquiries/[id]">) {
  const ctx = await getAppContext();
  const { user, db } = ctx;
  if (!can(user.role, "enquiries.manage")) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations();
  const tab = query.tab === "history" ? "history" : "followUps";

  const [enquiry, staff, quotations, history] = await Promise.all([
    getEnquiry(db, id),
    enquiryStaff(db),
    enquiryQuotations(db, id),
    tab === "history" ? entityHistory(db, "enquiry", id, 20) : [],
  ]);
  if (!enquiry) notFound();
  const deleted = enquiry.deletedAt !== null;
  const isOwner = can(user.role, "enquiries.delete");
  const { customer, assignedTo } = enquiry;
  const contact = contactOf(enquiry);
  const deciding = decidingQuotation(enquiry.status, quotations);
  const canQuote = !deleted && !customer?.deletedAt && enquiry.status !== "LOST";
  const list = returnView(query);

  // Whoever has it now stays in the list, also after their login was turned off.
  const canTakeIt = staff.some((person) => person.id === assignedTo?.id);
  const staffOptions = canTakeIt ? staff : [assignedTo ?? { id: "", name: t("enquiries.nobody") }, ...staff];

  const notGiven = <span className="text-muted-foreground">{t("enquiries.notGiven")}</span>;
  const details: { key: string; label: string; value: React.ReactNode }[] = [
    {
      key: "requirement",
      label: t("enquiries.requirement"),
      value: enquiry.requirement ? <span className="whitespace-pre-line">{enquiry.requirement}</span> : notGiven,
    },
    { key: "phone", label: t("enquiries.phone"), value: enquiry.phone ? <PhoneLink phone={enquiry.phone} /> : notGiven },
    { key: "source", label: t("enquiries.source"), value: t(`enquiries.sources.${enquiry.source}`) },
    { key: "assignedTo", label: t("enquiries.assignedTo"), value: assignedTo?.name ?? t("enquiries.nobody") },
  ];
  const added = formatDay(enquiry.createdAt);

  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {enquiry.name}
            <EnquiryStatusBadge status={enquiry.status} />
            {deleted && <StatusBadge tone="grey">{t("enquiries.deletedBadge")}</StatusBadge>}
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4">
            {t(`enquiries.sources.${enquiry.source}`)}
            <EnquiryAge status={enquiry.status} createdAt={enquiry.createdAt} />
          </span>
        }
        back={{ href: enquiriesHref(list), label: t("enquiries.title") }}
        className="mb-0"
        actions={
          <>
            <ContactButtons contact={contact} callLabel={t("enquiries.call")} whatsappLabel={t("enquiries.whatsapp")} />
            {!deleted && <EditEnquiryButton />}
          </>
        }
      />

      {enquiry.deletedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">
          <p>{t("enquiries.deletedBanner", { date: formatDay(enquiry.deletedAt) })}</p>
          {isOwner && <RestoreEnquiryButton id={enquiry.id} />}
        </div>
      )}

      {!deleted && (
        <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <h2 className="font-semibold">{t(`enquiries.nextStep.${enquiry.status}`)}</h2>
          {enquiry.status === "LOST" && enquiry.lostReason && (
            <div className="grid gap-1 rounded-lg bg-red-50 px-3 py-2.5 text-red-900">
              <p className="font-medium">{t(`enquiries.lostReasons.${enquiry.lostReason}`)}</p>
              {enquiry.lostNote && <p className="text-sm break-words whitespace-pre-line">{enquiry.lostNote}</p>}
            </div>
          )}
          {deciding && (
            <p className="text-sm text-muted-foreground">
              {t(enquiry.status === "WON" ? "enquiries.wonWithQuote" : "enquiries.quoteDecides", { number: deciding.number })}
            </p>
          )}
          <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
            {deciding ? (
              <Link href={quoteHref(deciding.id)} className={buttonVariants()}>
                {t("enquiries.openQuote", { number: deciding.number })}
              </Link>
            ) : null}
            {canQuote && (
              <Link
                href={newQuoteHref({ enquiryId: enquiry.id })}
                className={buttonVariants({ variant: enquiry.status === "NEW" && quotations.length === 0 ? "default" : "outline" })}
              >
                <FilePlus2 aria-hidden />
                {t("quotations.make")}
              </Link>
            )}
          </div>
          {!deciding && (
            <StatusActions id={enquiry.id} status={enquiry.status} name={enquiry.name} />
          )}
        </section>
      )}

      {quotations.length > 0 && (
        <section className="grid grid-cols-1 gap-3">
          <h2 className="font-semibold">{t("quotations.ofEnquiry")}</h2>
          <QuoteList rows={quotations} today={todayIST()} ofSubject />
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-xl bg-card ring-1 ring-foreground/10">
          <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("enquiries.details")}</h2>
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
            <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("enquiries.customer")}</h2>
            {customer ? (
              <Link
                href={`/customers/${customer.id}`}
                className="flex min-h-14 items-center gap-3 rounded-b-xl px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
                    {customer.name}
                    {customer.deletedAt && <StatusBadge tone="grey">{t("enquiries.deletedBadge")}</StatusBadge>}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {customer.city ?? t("enquiries.openCustomer")}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ) : (
              <div className="grid justify-items-start gap-3 px-4 py-4 sm:px-5">
                {enquiry.status === "WON" ? (
                  <p className="flex items-start gap-2 text-sm">
                    <PartyPopper className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                    {t("enquiries.wonAddCustomer")}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("enquiries.notCustomerYet")}</p>
                )}
                {!deleted && (
                  <Link
                    href={`/customers/new?enquiry=${enquiry.id}`}
                    className={buttonVariants({ variant: enquiry.status === "WON" ? "default" : "outline" })}
                  >
                    <UserPlus aria-hidden />
                    {t("enquiries.addAsCustomer")}
                  </Link>
                )}
              </div>
            )}
          </section>
          <p className="text-sm text-muted-foreground">
            {enquiry.createdBy
              ? t("enquiries.addedBy", { name: enquiry.createdBy.name, date: added })
              : t("enquiries.addedOn", { date: added })}
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-3">
        <LinkTabs
          label={t("enquiries.tabsLabel")}
          tabs={[
            {
              key: "followUps",
              label: t("nav.followUps"),
              href: enquiryHref(enquiry.id, list),
              active: tab === "followUps",
            },
            {
              key: "history",
              label: t("enquiries.history"),
              href: enquiryHref(enquiry.id, list, "history"),
              active: tab === "history",
            },
          ]}
        />
        {tab === "followUps" ? (
          <SubjectFollowUps
            ctx={ctx}
            subject={{
              kind: "enquiry",
              id: enquiry.id,
              name: enquiry.name,
              detail: enquiry.requirement?.replace(/\s+/g, " ").slice(0, 80) ?? null,
            }}
            deleted={deleted}
          />
        ) : history.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">{t("enquiries.historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {isOwner && !deleted && (
        <div className="flex justify-end border-t pt-4">
          <DeleteEnquiryButton id={enquiry.id} name={enquiry.name} />
        </div>
      )}

      {!deleted && (
        <EditEnquiryPanel
          id={enquiry.id}
          saved={{
            name: enquiry.name,
            phone: enquiry.phone ?? "",
            requirement: enquiry.requirement ?? "",
            source: enquiry.source,
            customerId: enquiry.customerId ?? "",
            assignedToId: enquiry.assignedToId ?? "",
          }}
          linked={customer ? { id: customer.id, name: customer.name, city: customer.city } : undefined}
          staff={staffOptions}
          canRestore={can(user.role, "customers.delete")}
        />
      )}
    </div>
  );
}
