import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { buttonVariants } from "@/components/ui/button";
import type { OrderDetail } from "@/features/orders/queries";
import { formatQty } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { billedState, openQty } from "../from-order";
import { invoiceHref, newInvoiceHref } from "../list-url";
import type { InvoiceListRow } from "../queries";
import { InvoiceBadge } from "./invoice-badge";

/** On an order, for Owner and Accounts: what is billed of each item, its invoices, and "Make invoice". */
export async function OrderBilling({
  order,
  invoices,
  canMake,
  ratesToCheck,
  canCancelOrder,
  today,
}: {
  order: Pick<OrderDetail, "id" | "items" | "status">;
  invoices: InvoiceListRow[];
  canMake: boolean;
  /** First the owner looks at the rates. */
  ratesToCheck: boolean;
  /** Owner: they are told why this order can't be cancelled. */
  canCancelOrder: boolean;
  today: Date;
}) {
  const [t, tu] = await Promise.all([getTranslations("invoices"), getTranslations("units")]);
  const billed = billedState(order.items.map((line) => ({ qty: line.qty, invoicedQty: line.invoicedQty })));
  const live = invoices.some((invoice) => invoice.status === "ISSUED");
  return (
    <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <h2 className="font-semibold">{t("title")}</h2>
      {billed !== "none" && (
        <ul className="grid gap-2 text-sm">
          {order.items.map((line) => {
            const open = openQty({ qty: line.qty, billed: line.invoicedQty });
            const unit = tu(line.unit);
            return (
              <li key={line.id} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="min-w-0 wrap-anywhere">{line.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {t("billedOf", { billed: formatQty(line.invoicedQty), ordered: `${formatQty(line.qty)} ${unit}` })}
                  {" · "}
                  <span className={cn(!open.isZero() && "font-medium text-amber-800")}>
                    {open.isZero() ? t("nothingOpen") : t("stillOpen", { qty: `${formatQty(open)} ${unit}` })}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {invoices.length > 0 && (
        <ul className="divide-y rounded-lg border" aria-label={t("title")}>
          {invoices.map((invoice) => (
            <li key={invoice.id}>
              <Link
                href={invoiceHref(invoice.id)}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2.5 transition-colors hover:bg-muted/50"
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{invoice.number}</span>
                  <DateText value={invoice.invoiceDate} className="text-sm text-muted-foreground" />
                  <InvoiceBadge invoice={invoice} today={today} />
                </span>
                <MoneyText
                  value={invoice.grandTotal}
                  className={cn("font-medium", invoice.status === "CANCELLED" && "text-muted-foreground line-through")}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {invoices.length === 0 && <p className="text-sm text-muted-foreground">{t("notBilled")}</p>}
      {canMake &&
        (ratesToCheck ? (
          <p className="text-sm text-amber-900">{t("problems.ratesToCheck")}</p>
        ) : (
          <div className="flex flex-wrap *:grow sm:*:grow-0">
            <Link href={newInvoiceHref({ order: order.id })} className={buttonVariants({ variant: billed === "all" ? "outline" : "default" })}>
              <FilePlus2 aria-hidden />
              {t(billed === "all" ? "makeMore" : billed === "part" ? "makeRest" : "make")}
            </Link>
          </div>
        ))}
      {live && canCancelOrder && <p className="text-sm text-muted-foreground">{t("orderIsBilled")}</p>}
    </section>
  );
}
