import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { getEnquiry } from "@/features/enquiries/queries";
import { QuotationForm } from "@/features/quotations/components/quotation-form";
import { WantedNote } from "@/features/quotations/components/wanted-note";
import { formParts, newStart } from "@/features/quotations/start";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** Empty, for a customer (`?customer=…`), or from an enquiry (`?enquiry=…`). */
export default async function NewQuotationPage({ searchParams }: PageProps<"/quotes/new">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "quotations.manage")) return <NoAccess />;
  const t = await getTranslations();

  const { enquiry: enquiryId, customer: customerId } = await searchParams;
  const enquiry = typeof enquiryId === "string" ? await getEnquiry(ctx.db, enquiryId) : undefined;
  if (enquiry === null) notFound();
  if (enquiry && (enquiry.deletedAt || enquiry.customer?.deletedAt)) redirect(`/enquiries/${enquiry.id}`);

  const { company, ...parts } = await formParts(ctx);
  const start = await newStart(ctx, company, {
    enquiry,
    customerId: typeof customerId === "string" ? customerId : undefined,
  });
  const back = enquiry
    ? { href: `/enquiries/${enquiry.id}`, label: enquiry.name }
    : customerId && start.customer
      ? { href: `/customers/${start.customer.id}?tab=quotations`, label: start.customer.name }
      : { href: "/quotes", label: t("quotations.title") };

  return (
    <>
      <PageHeader title={t("quotations.newTitle")} back={back} />
      {enquiry?.requirement && (
        <WantedNote title={t("quotations.wantedTitle", { name: enquiry.name })} text={enquiry.requirement} />
      )}
      {/* The key: Next keeps this screen alive with whatever was typed. Another customer or enquiry
          needs a form of its own. */}
      <QuotationForm
        key={enquiry?.id ?? (typeof customerId === "string" ? customerId : "new")}
        start={start}
        customerFixed={enquiry?.customerId != null}
        company={company}
        {...parts}
      />
    </>
  );
}
