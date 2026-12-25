import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { QuotationForm } from "@/features/quotations/components/quotation-form";
import { WantedNote } from "@/features/quotations/components/wanted-note";
import { quoteHref } from "@/features/quotations/list-url";
import { getQuotation } from "@/features/quotations/queries";
import { formParts, savedStart } from "@/features/quotations/start";
import { canMove } from "@/features/quotations/status";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** A draft is changed in place; a sent quotation gets its next version. */
export default async function EditQuotationPage({ params }: PageProps<"/quotes/[id]/edit">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "quotations.manage")) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations("quotations");
  const quotation = await getQuotation(ctx.db, id);
  if (!quotation) notFound();

  const { number, currentRevision, customer, enquiry } = quotation;
  const revising = canMove(quotation, "REVISE");
  const back = { href: quoteHref(id), label: number };
  const closed = customer.deletedAt
    ? t("deletedCustomerForm", { name: customer.name })
    : !revising && !canMove(quotation, "EDIT")
      ? t("closedCantEdit")
      : null;
  if (closed) {
    return (
      <>
        <PageHeader title={t("editTitle", { number })} back={back} />
        <div className="grid justify-items-start gap-3 rounded-xl bg-slate-100 p-4 text-slate-800 ring-1 ring-slate-500/20">
          <p>{closed}</p>
          <Link href={quoteHref(id)} className={buttonVariants({ variant: "outline" })}>
            {t("openIt")}
          </Link>
        </div>
      </>
    );
  }

  const { company, ...parts } = await formParts(ctx);
  const start = await savedStart(ctx, company, quotation);
  const revision = revising ? currentRevision + 1 : currentRevision;

  return (
    <>
      <PageHeader
        title={revision > 1 ? t("reviseTitle", { number, version: revision }) : t("editTitle", { number })}
        description={
          revision > 1 ? t("reviseNote", { current: revision - 1, version: revision }) : undefined
        }
        back={back}
      />
      {enquiry?.requirement && !enquiry.deletedAt && (
        <WantedNote title={t("wantedTitle", { name: enquiry.name })} text={enquiry.requirement} />
      )}
      <QuotationForm
        key={id}
        start={start}
        customerFixed={quotation.sentAt !== null || quotation.enquiryId !== null}
        revision={revision > 1 ? revision : undefined}
        company={company}
        {...parts}
      />
    </>
  );
}
