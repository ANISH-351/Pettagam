import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { OrderForm } from "@/features/orders/components/order-form";
import { orderHref } from "@/features/orders/list-url";
import { getOrder, hasReceipts, isBilled, orderPrices } from "@/features/orders/queries";
import { formParts, savedStart } from "@/features/orders/start";
import { customerIsFixed, isOpen } from "@/features/orders/status";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function EditOrderPage({ params }: PageProps<"/orders/[id]/edit">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "orders.manage")) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations("orders");
  const order = await getOrder(ctx.db, id);
  if (!order) notFound();

  const title = t("editTitle", { number: order.number });
  const back = { href: orderHref(id), label: order.number };
  const closed = order.customer.deletedAt
    ? t("customerDeletedBanner", { name: order.customer.name })
    : !isOpen(order.status)
      ? t("cantEdit")
      : null;
  if (closed) {
    return (
      <>
        <PageHeader title={title} back={back} />
        <div className="grid justify-items-start gap-3 rounded-xl bg-slate-100 p-4 text-slate-800 ring-1 ring-slate-500/20">
          <p>{closed}</p>
          <Link href={orderHref(id)} className={buttonVariants({ variant: "outline" })}>
            {t("openIt")}
          </Link>
        </div>
      </>
    );
  }

  const parts = await formParts(ctx);
  const saved = await orderPrices(ctx.db, id);
  const start = await savedStart(ctx, order, parts.prices ? saved : null);

  return (
    <>
      <PageHeader title={title} back={back} />
      {parts.prices && saved.ratesToCheck && (
        <p className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-600/30">{t("ratesInForm")}</p>
      )}
      <OrderForm
        key={id}
        start={start}
        customerFixed={customerIsFixed({ ...order, hasReceipts: hasReceipts(saved), billed: isBilled(order) })}
        {...parts}
      />
    </>
  );
}
