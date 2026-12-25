import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { OrderForm } from "@/features/orders/components/order-form";
import { ordersHref } from "@/features/orders/list-url";
import { formParts, newStart } from "@/features/orders/start";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** Empty, or for a customer (`?customer=…`). */
export default async function NewOrderPage({ searchParams }: PageProps<"/orders/new">) {
  const ctx = await getAppContext();
  if (!can(ctx.user.role, "orders.manage")) return <NoAccess />;
  const t = await getTranslations("orders");
  const { customer } = await searchParams;
  const customerId = typeof customer === "string" ? customer : undefined;

  const [parts, start] = await Promise.all([formParts(ctx), newStart(ctx, customerId)]);
  const back =
    start.customer && can(ctx.user.role, "customers.view")
      ? { href: `/customers/${start.customer.id}?tab=orders`, label: start.customer.name }
      : { href: ordersHref(), label: t("title") };

  return (
    <>
      <PageHeader title={t("newTitle")} back={back} />
      {/* The key: Next keeps this screen alive with whatever was typed; another customer needs a form of its own. */}
      <OrderForm key={customerId ?? "new"} start={start} customerFixed={false} {...parts} />
    </>
  );
}
