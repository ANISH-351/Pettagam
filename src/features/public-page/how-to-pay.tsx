import { Check, Landmark, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/shared/copy-button";
import { QrCode } from "@/components/shared/qr-code";
import { buttonVariants } from "@/components/ui/button";
import type { Seller } from "@/features/documents/document";
import type { AppLocale } from "@/i18n/config";
import { formatMoney, toDec, type Dec } from "@/lib/money";
import { whatsappLink } from "@/lib/phone";
import { aboveUpiLimit, UPI_LIMIT, upiAddress } from "@/lib/upi";
import { cn } from "@/lib/utils";

type Bank = { label: string; value: string; copy: boolean };

/**
 * How the buyer can pay, on the page of an invoice and of all open bills (plans/09-payments.md, defaults 22 to 24).
 * Somebody who reads this on the phone they pay with can't scan the code: there the copy buttons come first.
 */
export async function HowToPay({
  seller,
  locale,
  amount,
  about,
  paidText,
}: {
  seller: Seller;
  locale: AppLocale;
  /** What they are asked to pay. */
  amount: Dec;
  /** The number of the bill, or who pays: it stands with the payment on our bank statement. */
  about: string;
  /** The message to us behind "Tell us that you paid". */
  paidText: string;
}) {
  const [t, td, tc] = await Promise.all([
    getTranslations({ locale, namespace: "publicPage" }),
    getTranslations({ locale, namespace: "documents" }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  const { upiId, bankAccountNumber } = seller;
  const large = aboveUpiLimit(amount);
  const bank: Bank[] = bankAccountNumber
    ? [
        { label: td("accountName"), value: seller.bankAccountName ?? seller.name, copy: false },
        { label: td("accountNumber"), value: bankAccountNumber, copy: true },
        ...(seller.bankIfsc ? [{ label: td("ifsc"), value: seller.bankIfsc, copy: true }] : []),
        ...(seller.bankName
          ? [{ label: td("bankName"), value: [seller.bankName, seller.bankBranch].filter(Boolean).join(", "), copy: false }]
          : []),
      ]
    : [];
  if ((!upiId && bank.length === 0) || !amount.greaterThan(0)) return null;
  const payTo = upiId && { upiId, name: seller.upiPayeeName ?? seller.name, note: about };
  const copied = tc("copied");

  return (
    <section id="pay" className="grid scroll-mt-4 grid-cols-1 gap-5 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold">{t("howToPay")}</h2>
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold tabular-nums">{formatMoney(amount)}</span>
          <CopyButton text={toDec(amount).toFixed(2)} label={t("copyAmount")} copiedLabel={copied} />
        </p>
      </div>
      {large && upiId && (
        <p className="text-sm text-muted-foreground">
          {t(bank.length > 0 ? "aboveLimitBank" : "aboveLimit", { limit: formatMoney(UPI_LIMIT) })}
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {payTo && (
          <div className={cn("grid grid-cols-1 content-start gap-3", large && bank.length > 0 && "order-2")}>
            <h3 className="flex items-center gap-2 font-medium">
              <Smartphone className="size-5 text-muted-foreground" aria-hidden />
              {t("payUpi")}
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 font-medium wrap-anywhere">{payTo.upiId}</span>
              <CopyButton text={payTo.upiId} label={t("copyUpi")} copiedLabel={copied} />
            </div>
            {seller.upiLinks && !large && (
              <a href={upiAddress({ ...payTo, amount })} className={buttonVariants({ size: "lg", className: "sm:hidden" })}>
                {t("openUpi")}
              </a>
            )}
            <div className="grid justify-items-center gap-1.5">
              <QrCode
                text={upiAddress({ ...payTo, amount: large ? null : amount })}
                label={t("qrLabel")}
                className="w-full max-w-56 rounded-lg ring-1 ring-foreground/10"
              />
              <p className="text-center text-sm text-muted-foreground">{t(large ? "scanNoAmount" : "scan")}</p>
            </div>
          </div>
        )}
        {bank.length > 0 && (
          <div className="grid grid-cols-1 content-start gap-3">
            <h3 className="flex items-center gap-2 font-medium">
              <Landmark className="size-5 text-muted-foreground" aria-hidden />
              {t("payBank")}
            </h3>
            <dl className="divide-y">
              {bank.map(({ label, value, copy }) => (
                <div key={label} className="flex min-h-13 items-center justify-between gap-3 py-1">
                  <div className="min-w-0">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="font-medium wrap-anywhere tabular-nums">{value}</dd>
                  </div>
                  {copy && <CopyButton text={value} label={tc("copy")} copiedLabel={copied} />}
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      {seller.phone && (
        <div className="grid grid-cols-1 justify-items-start gap-2 border-t pt-4">
          <p className="text-sm text-muted-foreground">{t("paidHint")}</p>
          <a
            href={whatsappLink(seller.phone, paidText)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}
          >
            <Check className="text-emerald-700" aria-hidden />
            {t("tellPaid")}
          </a>
        </div>
      )}
    </section>
  );
}
