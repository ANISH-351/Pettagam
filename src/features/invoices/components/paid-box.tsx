import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { ChequeBadge } from "@/features/cheques/components/cheque-badge";
import { orderHref } from "@/features/orders/list-url";
import { paymentHref } from "@/features/payments/list-url";
import { formatMoney, toDec } from "@/lib/money";
import type { InvoiceDetail } from "../queries";

/** The total, what was taken off it, and what is left. */
export async function PaidBox({ invoice, canOpen }: { invoice: InvoiceDetail; /** The receipts themselves. */ canOpen: boolean }) {
  const [t, tp] = await Promise.all([getTranslations("invoices"), getTranslations("payments")]);
  const { allocations, order } = invoice;
  return (
    <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <h2 className="font-semibold">{t("paidTitle")}</h2>
      <dl className="grid gap-2">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <dt className="text-muted-foreground">{t("total")}</dt>
          <dd>
            <MoneyText value={invoice.grandTotal} />
          </dd>
        </div>
        {allocations.map(({ payment, amount }) => (
          <div key={payment.number} className="flex items-baseline justify-between gap-4 text-sm">
            <dt className="flex min-w-0 flex-wrap gap-x-2 text-muted-foreground">
              {canOpen ? (
                <Link href={paymentHref(payment.id)} className="-my-3 py-3 font-medium text-primary underline-offset-4 hover:underline">
                  {t("receipt", { number: payment.number })}
                </Link>
              ) : (
                <span>{t("receipt", { number: payment.number })}</span>
              )}
              <span className="tabular-nums">{payment.cheque ? t("chequeNumber", { number: payment.cheque.chequeNumber }) : tp(`modes.${payment.mode}`)}</span>
              {payment.cheque && payment.status === "PENDING" && <ChequeBadge status={payment.cheque.status} payment={payment.status} />}
              <DateText value={payment.paymentDate} />
              {!payment.tdsAmount.isZero() && <span>{tp("withTds", { amount: formatMoney(payment.tdsAmount) })}</span>}
              {!payment.discountAmount.isZero() && <span>{tp("withDiscount", { amount: formatMoney(payment.discountAmount) })}</span>}
              {payment.orderId !== null && payment.orderId !== invoice.orderId && (
                <Link href={orderHref(payment.orderId)} className="-my-3 py-3 font-medium text-primary underline-offset-4 hover:underline">
                  {t("otherOrder")}
                </Link>
              )}
            </dt>
            <dd className="shrink-0">
              − <MoneyText value={amount} />
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t pt-2 font-semibold">
          <dt>{t("left")}</dt>
          <dd>
            <MoneyText value={invoice.balanceDue} />
          </dd>
        </div>
      </dl>
      {allocations.length === 0 && order && toDec(invoice.balanceDue).greaterThan(0) && (
        <p className="text-sm text-muted-foreground">{t("noAdvance")}</p>
      )}
    </section>
  );
}
