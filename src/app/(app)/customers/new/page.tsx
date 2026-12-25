import { notFound, redirect } from "next/navigation";
import { MessageSquareQuote } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { CustomerForm, type CustomerValues } from "@/features/customers/components/customer-form";
import { customerDefaults, customerTags, findDuplicates } from "@/features/customers/queries";
import { createScope } from "@/features/customers/scope";
import { CUSTOMER_FIELDS } from "@/features/customers/schemas";
import { getEnquiry } from "@/features/enquiries/queries";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** Also opened from an enquiry (`?enquiry=…`), with its name and mobile filled in. */
export default async function NewCustomerPage({ searchParams }: PageProps<"/customers/new">) {
  const { user, db } = await getAppContext();
  const scope = createScope(user.role);
  if (!scope) return <NoAccess />;
  const t = await getTranslations();

  const { enquiry: enquiryId } = await searchParams;
  const enquiry =
    typeof enquiryId === "string" && can(user.role, "enquiries.manage") ? await getEnquiry(db, enquiryId) : undefined;
  if (enquiry === null) notFound();
  if (enquiry?.customerId || enquiry?.deletedAt) redirect(`/enquiries/${enquiry.id}`);

  const [defaults, tags, knownMatches] = await Promise.all([
    customerDefaults(db, user.companyId),
    customerTags(db),
    enquiry?.phone ? findDuplicates(db, { phones: [enquiry.phone], gstin: null }) : [],
  ]);
  const empty = Object.fromEntries(CUSTOMER_FIELDS.map((field) => [field, ""])) as CustomerValues;
  const back = enquiry
    ? { href: `/enquiries/${enquiry.id}`, label: enquiry.name }
    : { href: "/customers", label: t("customers.title") };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("customers.newTitle")} back={back} />
      {enquiry?.requirement && (
        <p className="mb-5 flex items-start gap-2.5 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          <MessageSquareQuote className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="line-clamp-4 min-w-0 break-words whitespace-pre-line">{enquiry.requirement}</span>
        </p>
      )}
      {/* The key: Next keeps this screen alive with whatever was typed. Another enquiry needs a fresh form,
          or it would show the last one's name and warnings, and link the wrong customer. */}
      <CustomerForm
        key={enquiry?.id ?? "new"}
        saved={{
          ...empty,
          stateCode: defaults.stateCode,
          name: enquiry?.name ?? "",
          phone: enquiry?.phone ?? "",
        }}
        scope={scope}
        tagSuggestions={tags.map((tag) => tag.name)}
        defaultCreditDays={defaults.creditDays}
        canRestore={can(user.role, "customers.delete")}
        enquiryId={enquiry?.id}
        knownMatches={knownMatches}
      />
    </div>
  );
}
