import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { InvoiceForm } from "@/features/invoices/components/invoice-form";
import { invoiceHref, oldDuesHref } from "@/features/invoices/list-url";
import { getInvoice } from "@/features/invoices/queries";
import { formParts, savedStart } from "@/features/invoices/start";
import { canChange, deductedBy } from "@/features/invoices/status";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "invoices.manage")) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations("invoices");
  const invoice = await getInvoice(ctx.db, id);
  if (!invoice) notFound();
  if (invoice.kind === "OPENING_BALANCE") redirect(oldDuesHref(invoice.customerId));

  const title = t("editTitle", { number: invoice.number });
  const back = { href: invoiceHref(id), label: invoice.number };
  const deduction = deductedBy(invoice);
  const closed = invoice.customer.deletedAt
    ? t("problems.customerDeleted")
    : !canChange(invoice)
      ? t("problems.cantChange")
      : deduction && t("problems.hasDeduction", { receipt: deduction.number });
  if (closed) {
    return (
      <>
        <PageHeader title={title} back={back} />
        <div className="grid justify-items-start gap-3 rounded-xl bg-slate-100 p-4 text-slate-800 ring-1 ring-slate-500/20">
          <p>{closed}</p>
          <Link href={invoiceHref(id)} className={buttonVariants({ variant: "outline" })}>
            {t("openIt")}
          </Link>
        </div>
      </>
    );
  }

  const [parts, start] = await Promise.all([formParts(ctx), savedStart(ctx, invoice)]);
  return (
    <>
      <PageHeader title={title} back={back} />
      <InvoiceForm key={id} start={start} {...parts} />
    </>
  );
}
