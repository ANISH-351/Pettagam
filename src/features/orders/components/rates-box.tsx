import Link from "next/link";
import { Pencil, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { discountText } from "@/features/documents/lines";
import type { LastRate } from "@/features/documents/queries";
import { formatMoney } from "@/lib/money";
import { formatQty } from "@/lib/quantity";
import type { OrderDetail, OrderPrices } from "../queries";
import { isOpen } from "../status";
import { RatesRightButton } from "./order-actions";

/** Owner: which rates the app filled in for the Supervisor, next to what this customer paid last. */
export async function RatesBox({
  order,
  prices,
  last,
}: {
  order: Pick<OrderDetail, "id" | "status" | "updatedAt">;
  prices: OrderPrices;
  last: Record<string, LastRate>;
}) {
  const t = await getTranslations();
  const none = prices.items.some((line) => line.rate.isZero());
  const withDiscount = (rate: string, discount: string | null) => (discount ? `${rate} − ${discount}` : rate);

  return (
    <section className="grid gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30 sm:p-5">
      <div className="grid gap-1">
        <h2 className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
          {t("orders.ratesTitle")}
        </h2>
        <p className="text-sm">{t("orders.ratesText")}</p>
      </div>
      <ul className="divide-y divide-amber-600/20 rounded-lg bg-white/70 ring-1 ring-amber-600/20">
        {prices.items.map((line) => {
          const before = last[line.itemId];
          return (
            <li key={line.id} className="grid gap-0.5 px-3 py-2.5">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="min-w-0 font-medium wrap-anywhere">
                  {line.name} · {formatQty(line.qty)} {t(`units.${line.unit}`)}
                </span>
                <span className="font-medium tabular-nums">
                  {line.rate.isZero() ? (
                    <span className="text-red-800">{t("items.noRate")}</span>
                  ) : (
                    withDiscount(formatMoney(line.rate), discountText(line.discountType, line.discountValue))
                  )}
                </span>
              </span>
              <span className="text-sm text-amber-900">
                {before
                  ? t("documents.lastRate", {
                      rate: withDiscount(formatMoney(before.rate), discountText(before.discountType, before.discountValue)),
                      date: before.date,
                    })
                  : t("orders.noLastRate")}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
        <RatesRightButton id={order.id} stamp={order.updatedAt.toISOString()} />
        {isOpen(order.status) && (
          <Link href={`/orders/${order.id}/edit`} className={buttonVariants({ variant: "outline", className: "bg-white" })}>
            <Pencil aria-hidden />
            {t("orders.changeRates")}
          </Link>
        )}
      </div>
      {!isOpen(order.status) && <p className="text-sm">{t("orders.ratesClosed")}</p>}
      {none && <p className="text-sm font-medium">{t("orders.ratesZero")}</p>}
    </section>
  );
}
