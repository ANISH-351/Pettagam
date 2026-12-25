import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { InvoiceForm } from "@/features/invoices/components/invoice-form";
import { invoiceHref, invoicesHref } from "@/features/invoices/list-url";
import { billableOrder, getInvoice } from "@/features/invoices/queries";
import { cantBill, formParts, newStart } from "@/features/invoices/start";
import { orderHref } from "@/features/orders/list-url";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** Empty, for a customer (`?customer=…`), from an order (`?order=…`), or a cancelled invoice once more (`?again=…`). */
export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "invoices.manage")) return <NoAccess />;
  const t = await getTranslations("invoices");
  const query = await searchParams;
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const { db } = ctx;

  const again = one("again") ? await getInvoice(db, one("again")!) : null;
  if (one("again") && again?.kind !== "TAX_INVOICE") notFound();
  const orderId = again ? again.orderId : one("order");
  const found = orderId ? await billableOrder(db, orderId) : null;
  if (one("order") && !found) notFound();
  // The order was cancelled after its invoice: made again, the invoice stands on its own.
  const order = again && found?.status === "CANCELLED" ? null : found;

  const back = again
    ? { href: invoiceHref(again.id), label: again.number }
    : order
      ? { href: orderHref(order.id), label: order.number }
      : { href: invoicesHref(), label: t("title") };
  const title = order ? t("newFromOrder", { number: order.number }) : t("newTitle");

  const problem = order && cantBill(order);
  const deleted = again?.customer.deletedAt ? "customerDeleted" : null;
  if (problem || deleted) {
    return (
      <>
        <PageHeader title={title} back={back} />
        <div className="grid justify-items-start gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
          <p>{t(`problems.${problem || deleted!}`)}</p>
          <Link href={back.href} className={buttonVariants({ variant: "outline" })}>
            {back.label}
          </Link>
        </div>
      </>
    );
  }

  const customerId = one("customer");
  const [parts, start] = await Promise.all([formParts(ctx), newStart(ctx, { customerId, order, again })]);
  return (
    <>
      <PageHeader
        title={title}
        description={order && start.lines.length === 0 ? t("allBilled") : undefined}
        back={!order && !again && start.customer ? { href: `/customers/${start.customer.id}?tab=invoices`, label: start.customer.name } : back}
      />
      {again && <p className="mb-5 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">{t("againNote", { number: again.number })}</p>}
      {/* The key: Next keeps this screen alive with whatever was typed; another start needs a form of its own. */}
      <InvoiceForm key={again?.id ?? order?.id ?? customerId ?? "new"} start={start} {...parts} />
    </>
  );
}
