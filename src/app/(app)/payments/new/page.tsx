import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { knownBanks } from "@/features/cheques/queries";
import { MAX_DAYS_AHEAD } from "@/features/cheques/steps";
import { invoiceHref } from "@/features/invoices/list-url";
import { orderHref } from "@/features/orders/list-url";
import { PaymentForm } from "@/features/payments/components/payment-form";
import { paymentHref, paymentsHref } from "@/features/payments/list-url";
import { getPayment } from "@/features/payments/queries";
import { newStart } from "@/features/payments/start";
import { addDays, toISODate, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** Empty, for a customer (`?customer=…`, with `&by=cheque` for another cheque of theirs), for an invoice (`?invoice=…`), or a cancelled receipt once more (`?again=…`). */
export default async function NewPaymentPage({ searchParams }: PageProps<"/payments/new">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "payments.manage")) return <NoAccess />;
  const t = await getTranslations("payments");
  const query = await searchParams;
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const { db } = ctx;

  const againId = one("again");
  const again = againId ? await getPayment(db, againId) : null;
  if (againId && again?.status !== "CANCELLED") notFound();
  // The advance of an order is recorded on the order, which knows how much is still open there.
  if (again?.order && again.order.status !== "CANCELLED") redirect(`${orderHref(again.order.id)}?advance=1&again=${again.id}`);
  const invoiceId = one("invoice");
  const invoice = invoiceId
    ? await db.invoice.findUnique({ where: { id: invoiceId }, select: { id: true, number: true, customerId: true, status: true } })
    : null;
  if (invoiceId && !invoice) notFound();
  if (invoice?.status === "CANCELLED") redirect(invoiceHref(invoice.id));

  const byCheque = one("by") === "cheque";
  const [start, banks] = await Promise.all([
    newStart(ctx, { customerId: invoice?.customerId ?? one("customer"), invoiceId: invoice?.id, again, byCheque }),
    knownBanks(db),
  ]);
  const today = todayIST();
  const back = again
    ? { href: paymentHref(again.id), label: again.number }
    : invoice
      ? { href: invoiceHref(invoice.id), label: invoice.number }
      : start.customer
        ? { href: `/customers/${start.customer.id}?tab=payments`, label: start.customer.name }
        : { href: paymentsHref(), label: t("title") };

  if ((again || invoice) && !start.customer) {
    return (
      <>
        <PageHeader title={t("newTitle")} back={back} />
        <div className="grid justify-items-start gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
          <p>{t("problems.customerDeleted")}</p>
          <Link href={back.href} className={buttonVariants({ variant: "outline" })}>
            {back.label}
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title={t("newTitle")} back={back} />
      {again && <p className="mb-5 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">{t("againNote", { number: again.number })}</p>}
      {/* The key: Next keeps this screen alive with whatever was typed; another start needs a form of its own. */}
      <PaymentForm
        key={`${again?.id ?? invoice?.id ?? start.customer?.id ?? "new"}${byCheque ? ":cheque" : ""}`}
        start={start}
        today={toISODate(today)}
        banks={banks}
        lastChequeDate={toISODate(addDays(today, MAX_DAYS_AHEAD))}
        discountNeedsNote={!can(ctx.user.role, "payments.freeDiscount")}
      />
    </>
  );
}
