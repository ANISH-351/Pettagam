import { getTranslations } from "next-intl/server";
import { QrCode } from "@/components/shared/qr-code";
import type { Seller } from "@/features/documents/document";
import type { AppLocale } from "@/i18n/config";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { aboveUpiLimit, upiAddress } from "@/lib/upi";
import type { Statement } from "../statement";

/** All open bills of a customer on A4, for the PDF. Sizes are in points, as on paper. */
export async function StatementSheet({
  statement: { customer, today, bills, total, overdue, ask, lastPayment, cheques },
  seller,
  locale,
  logo,
}: {
  statement: Statement;
  seller: Seller;
  locale: AppLocale;
  logo: string | null;
}) {
  const [t, td] = await Promise.all([
    getTranslations({ locale, namespace: "publicPage" }),
    getTranslations({ locale, namespace: "documents" }),
  ]);
  const lines = (address: string | null, city: string | null, pincode: string | null) =>
    [address, [city, pincode].filter(Boolean).join(" ")].filter((line): line is string => !!line);
  const bank = seller.bankAccountNumber
    ? [
        [td("accountName"), seller.bankAccountName ?? seller.name],
        [td("accountNumber"), seller.bankAccountNumber],
        [td("ifsc"), seller.bankIfsc],
        [td("bankName"), [seller.bankName, seller.bankBranch].filter(Boolean).join(", ")],
      ].filter((row): row is [string, string] => !!row[1])
    : [];
  const { upiId } = seller;
  const large = aboveUpiLimit(ask);
  return (
    <main lang={locale} data-print-ready className="text-[9pt] leading-[1.45] text-slate-900">
      <header className="flex items-start justify-between gap-[8mm] border-b-[1.5pt] border-slate-900 pb-[4mm]">
        <div className="flex min-w-0 items-start gap-[4mm]">
          {/* eslint-disable-next-line @next/next/no-img-element -- embedded in the page, nothing to optimise */}
          {logo && <img src={logo} alt="" className="max-h-[20mm] max-w-[38mm] shrink-0 object-contain" />}
          <div className="min-w-0 wrap-anywhere">
            <p className="text-[14pt] leading-tight font-bold">{seller.name}</p>
            {lines(seller.address, seller.city, seller.pincode).map((line, index) => (
              <p key={index} className="whitespace-pre-line">
                {line}
              </p>
            ))}
            {seller.gstin && <p className="font-medium">{td("gstinLine", { gstin: seller.gstin })}</p>}
            <p>{[seller.phone && formatPhone(seller.phone), seller.email].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <h1 className="text-[14pt] leading-tight font-bold">{t("statementTitle")}</h1>
          <p>{t("asOf", { date: formatDate(today) })}</p>
        </div>
      </header>

      <section className="my-[4mm] wrap-anywhere">
        <p className="text-slate-500">{td("to")}</p>
        <p className="text-[11pt] font-semibold">{customer.name}</p>
        {customer.contactPerson && <p>{customer.contactPerson}</p>}
        {lines(customer.address, customer.city, customer.pincode).map((line, index) => (
          <p key={index} className="whitespace-pre-line">
            {line}
          </p>
        ))}
      </section>

      {bills.length === 0 ? (
        <p>{t(cheques.length > 0 ? "chequeWaiting" : "nothingOpen")}</p>
      ) : (
        <table className="w-full border-collapse tabular-nums">
          <thead>
            <tr className="border-y border-slate-400 bg-slate-100 text-left *:px-[1.5mm] *:py-[1.5mm] *:font-semibold">
              <th scope="col">{t("bill")}</th>
              <th scope="col">{td("date")}</th>
              <th scope="col">{td("dueDate")}</th>
              <th scope="col" className="text-right">{t("invoiceTotal")}</th>
              <th scope="col" className="text-right">{t("toPay")}</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((bill) => (
              <tr key={bill.id} className="break-inside-avoid border-b border-slate-200 *:px-[1.5mm] *:py-[1.5mm]">
                <td className="font-medium wrap-anywhere">{bill.number}</td>
                <td>{formatDate(bill.invoiceDate)}</td>
                <td>
                  {formatDate(bill.dueDate)}
                  {bill.dueDate < today && <span className="font-medium"> · {t("lateMark")}</span>}
                </td>
                <td className="text-right">{formatMoney(bill.grandTotal)}</td>
                <td className="text-right font-medium">{formatMoney(bill.balanceDue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <section className="mt-[4mm] flex break-inside-avoid items-start justify-between gap-[8mm]">
        <div className="flex min-w-0 flex-1 items-start gap-[5mm]">
          {upiId && ask.greaterThan(0) && (
            <div className="w-[34mm] shrink-0 text-center">
              <QrCode
                text={upiAddress({
                  upiId,
                  name: seller.upiPayeeName ?? seller.name,
                  amount: large ? null : ask,
                  note: bills.length === 1 ? bills[0].number : customer.name,
                })}
                label={t("qrLabel")}
                className="w-full"
              />
              <p className="text-[7.5pt] text-slate-600">{t(large ? "scanNoAmount" : "scan")}</p>
            </div>
          )}
          {(bank.length > 0 || upiId) && (
            <div className="min-w-0 wrap-anywhere">
              <h2 className="font-semibold">{td("bank")}</h2>
              <dl>
                {[...bank, ...(upiId ? [[td("upi"), upiId]] : [])].map(([label, value]) => (
                  <div key={label} className="flex gap-[2mm]">
                    <dt className="shrink-0 text-slate-600">{label}</dt>
                    <dd className="min-w-0 font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
        <dl className="w-[70mm] shrink-0 tabular-nums">
          {!overdue.isZero() && (
            <div className="flex justify-between gap-[4mm] px-[1.5mm] py-[0.6mm]">
              <dt className="text-slate-600">{t("ofItOverdue")}</dt>
              <dd>{formatMoney(overdue)}</dd>
            </div>
          )}
          <div className="mt-[1mm] flex items-baseline justify-between gap-[4mm] bg-slate-900 px-[1.5mm] py-[1.5mm] text-[11pt] font-bold text-white">
            <dt>{t("toPay")}</dt>
            <dd>{formatMoney(total)}</dd>
          </div>
        </dl>
      </section>
      {cheques.length > 0 && (
        <section className="mt-[4mm] break-inside-avoid tabular-nums">
          <h2 className="font-semibold">{t("chequesTitle")}</h2>
          <ul>
            {cheques.map((cheque) => (
              <li key={cheque.id}>
                {t("chequeLine", { number: cheque.chequeNumber, bank: cheque.bankName, date: formatDate(cheque.chequeDate) })}:{" "}
                <span className="font-medium">{formatMoney(cheque.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="text-slate-600">{t("chequesText")}</p>
        </section>
      )}
      {lastPayment && (
        <p className="mt-[4mm] text-slate-600">
          {t("lastPayment", { amount: formatMoney(lastPayment.amount), date: formatDate(lastPayment.date) })}
        </p>
      )}
    </main>
  );
}
