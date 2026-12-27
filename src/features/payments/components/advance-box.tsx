import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { ChequeBadge } from "@/features/cheques/components/cheque-badge";
import { invoiceHref } from "@/features/invoices/list-url";
import { toISODate } from "@/lib/dates";
import { formatMoney, toDec, type MoneyValue } from "@/lib/money";
import { cn } from "@/lib/utils";
import { advanceOf, counts, quickAmounts } from "../advance";
import { paymentHref } from "../list-url";
import type { Receipt } from "../queries";
import { CancelReceipt, RecordAdvance, type AdvanceCheques } from "./advance-panels";

/**
 * Total, advance and what is left of an order. The receipts themselves are for Owner and Accounts
 * (`receipts` is null for Sales, who sees the amounts only). Not shown to the Supervisor at all.
 */
export async function AdvanceBox({
  order,
  label,
  total,
  advances,
  receipts,
  canManage,
  cheques,
  today,
}: {
  order: { id: string; cancelled: boolean };
  label: string;
  total: MoneyValue;
  advances: Parameters<typeof advanceOf>[1];
  receipts: Receipt[] | null;
  /** Owner and Accounts: record one, and cancel one, also after the order was cancelled (money given back). */
  canManage: boolean;
  /** For the form; null when nothing can be recorded. */
  cheques: AdvanceCheques | null;
  today: Date;
}) {
  const t = await getTranslations("payments");
  const { received, left, over } = advanceOf(total, advances);

  return (
    <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <h2 className="font-semibold">{t("advance")}</h2>
      <dl className="grid gap-1.5">
        <Row label={t("orderTotal")} value={total} />
        <Row label={t("received")} value={received} />
        {!order.cancelled && <Row label={t("left")} value={left} strong />}
      </dl>
      {!order.cancelled && !over.isZero() && (
        <p className="text-sm text-muted-foreground">{t("over", { amount: formatMoney(over) })}</p>
      )}
      {order.cancelled && !received.isZero() && <p className="text-sm text-muted-foreground">{t("staysWithCustomer")}</p>}

      {receipts && receipts.length > 0 && (
        <ul className="divide-y rounded-lg border" aria-label={t("receipts")}>
          {receipts.map((receipt) => {
            const valid = counts(receipt);
            return (
              <li key={receipt.id} className="flex items-start gap-2 py-2.5 pr-1 pl-3">
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={cn("font-medium tabular-nums", !valid && "text-muted-foreground line-through")}>
                      {formatMoney(receipt.amount)}
                    </span>
                    <span className="text-sm">{t(`modes.${receipt.mode}`)}</span>
                    {receipt.cheque ? (
                      <>
                        <span className="text-sm tabular-nums">{receipt.cheque.chequeNumber}</span>
                        <ChequeBadge status={receipt.cheque.status} payment={receipt.status} />
                      </>
                    ) : (
                      !valid && <StatusBadge tone="grey">{t(`states.${receipt.status}`)}</StatusBadge>
                    )}
                  </p>
                  <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                    <Link href={paymentHref(receipt.id)} className="-my-3 py-3 font-medium text-primary underline-offset-4 hover:underline">
                      {receipt.number}
                    </Link>
                    <DateText value={receipt.paymentDate} />
                    {receipt.reference && <span className="wrap-anywhere">{t("referenceIs", { reference: receipt.reference })}</span>}
                  </p>
                  {receipt.note && <p className="text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">{receipt.note}</p>}
                  {receipt.allocations.length > 0 && (
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="text-muted-foreground">{t("usedFor")}</span>
                      {receipt.allocations.map(({ invoice, amount }) => (
                        <Link
                          key={invoice.id}
                          href={invoiceHref(invoice.id)}
                          className="-my-2 py-2 font-medium text-primary tabular-nums underline-offset-4 hover:underline"
                        >
                          {invoice.number} ({formatMoney(amount)})
                        </Link>
                      ))}
                    </p>
                  )}
                  {receipt.cancelReason && (
                    <p className="text-sm wrap-anywhere whitespace-pre-line">{t("cancelledBecause", { reason: receipt.cancelReason })}</p>
                  )}
                </div>
                {valid && canManage && (
                  <CancelReceipt id={receipt.id} number={receipt.number} label={`${formatMoney(receipt.amount)} · ${label}`} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canManage && cheques && !order.cancelled && !left.isZero() && (
        <div className="flex flex-wrap *:grow sm:*:grow-0">
          <RecordAdvance
            orderId={order.id}
            label={label}
            left={left.toFixed(2)}
            quick={quickAmounts(total, left)}
            today={toISODate(today)}
            cheques={cheques}
            cancelled={(receipts ?? [])
              .filter((receipt) => receipt.status === "CANCELLED")
              .map((receipt) => ({
                id: receipt.id,
                amount: receipt.amount.toFixed(2),
                paymentDate: toISODate(receipt.paymentDate),
                mode: receipt.mode,
                reference: receipt.reference ?? "",
                note: receipt.note ?? "",
                chequeNumber: receipt.cheque?.chequeNumber ?? "",
                bankName: receipt.cheque?.bankName ?? "",
                chequeDate: receipt.cheque ? toISODate(receipt.cheque.chequeDate) : "",
              }))}
          />
        </div>
      )}
      {canManage && !order.cancelled && toDec(total).isZero() && <p className="text-sm text-muted-foreground">{t("noTotal")}</p>}
    </section>
  );
}

function Row({ label, value, strong = false }: { label: string; value: MoneyValue; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "border-t pt-2 font-semibold" : "text-sm")}>
      <dt className={cn(!strong && "text-muted-foreground")}>{label}</dt>
      <dd>
        <MoneyText value={value} />
      </dd>
    </div>
  );
}
