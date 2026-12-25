import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { isStateCode } from "@/lib/states";
import { cn } from "@/lib/utils";
import type { CopyMark, DocumentData } from "../document";
import { HsnTable } from "./hsn-table";
import { totalRows } from "./totals-list";

type Paper = { doc: DocumentData; locale: AppLocale; logo: string | null };

/** The marks the GST rules ask for; they stay in English on a Tamil invoice too. */
const COPY_MARKS: Record<CopyMark, string> = {
  original: "ORIGINAL FOR RECIPIENT",
  transporter: "DUPLICATE FOR TRANSPORTER",
  supplierThird: "TRIPLICATE FOR SUPPLIER",
  supplierSecond: "DUPLICATE FOR SUPPLIER",
};

/** The A4 pages a PDF is made from: one document, or an invoice once for each who gets a copy. */
export async function PrintLayout({ doc, locale, logo }: Paper) {
  const t = await getTranslations({ locale, namespace: "documents" });
  const copies = doc.invoice?.copies ?? [null];
  return (
    <main lang={locale} data-print-ready className="text-[9pt] leading-[1.45] text-slate-900">
      {doc.invoice?.cancelled && (
        // A fixed element is printed on every page.
        <p className="fixed inset-0 z-10 flex items-center justify-center" aria-hidden>
          <span className="-rotate-45 border-[3pt] border-red-600/45 px-[8mm] py-[2mm] text-[52pt] leading-tight font-bold whitespace-nowrap text-red-600/45">
            {t("cancelledMark")}
          </span>
        </p>
      )}
      {copies.map((copy, index) => (
        <div key={copy} className={cn(index > 0 && "break-before-page")}>
          {copy && <p lang="en" className="mb-[2mm] text-right text-[7.5pt] font-medium tracking-wide text-slate-600">{COPY_MARKS[copy]}</p>}
          <Sheet doc={doc} locale={locale} logo={logo} />
        </div>
      ))}
    </main>
  );
}

/**
 * Sizes are in points, as on paper. The browser repeats the table heading on every page; lines, totals
 * and the bank details are never cut in two.
 */
async function Sheet({ doc, locale, logo }: Paper) {
  const [t, tu, ts] = await Promise.all([
    getTranslations({ locale, namespace: "documents" }),
    getTranslations({ locale, namespace: "units" }),
    getTranslations({ locale, namespace: "states" }),
  ]);
  const { seller, buyer, totals, invoice } = doc;
  const state = (code: string | null) =>
    invoice && isStateCode(code) ? t("stateLine", { state: ts(code), code }) : null;
  const place = doc.withGst && isStateCode(doc.placeOfSupply) ? ts(doc.placeOfSupply) : null;
  const withHsn = doc.lines.some((line) => line.hsnCode);
  const intra = doc.taxType === "INTRA_STATE";

  return (
    <>
      <header className="flex items-start justify-between gap-[8mm] border-b-[1.5pt] border-slate-900 pb-[4mm]">
        <div className="flex min-w-0 items-start gap-[4mm]">
          {/* eslint-disable-next-line @next/next/no-img-element -- embedded in the page, nothing to optimise */}
          {logo && <img src={logo} alt="" className="max-h-[20mm] max-w-[38mm] shrink-0 object-contain" />}
          <div className="min-w-0 wrap-anywhere">
            <p className="text-[14pt] leading-tight font-bold">{seller.name}</p>
            {seller.address.map((line, index) => (
              <p key={index} className="whitespace-pre-line">
                {line}
              </p>
            ))}
            {state(seller.stateCode) && <p>{state(seller.stateCode)}</p>}
            {seller.gstin && <p className="font-medium">{t("gstinLine", { gstin: seller.gstin })}</p>}
            <p>{[seller.phone && formatPhone(seller.phone), seller.email].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="max-w-[72mm] shrink-0 text-right">
          <h1 className="text-[14pt] leading-tight font-bold">{t(doc.heading)}</h1>
          <p className="text-[11pt] font-semibold">
            {doc.number}
            {doc.version > 1 && ` · v${doc.version}`}
          </p>
          <dl className="mt-[1.5mm]">
            <Fact label={t("date")} value={doc.date} />
            {doc.validUntil && <Fact label={t("validUntil")} value={doc.validUntil} />}
            {invoice && <Fact label={t("dueDate")} value={invoice.dueDate} />}
            {invoice?.orderNumber && <Fact label={t("orderNumber")} value={invoice.orderNumber} />}
            {invoice?.poNumber && <Fact label={t("poNumber")} value={invoice.poNumber} />}
            {place && <Fact label={t("placeOfSupply")} value={place} />}
          </dl>
        </div>
      </header>

      <section className="my-[4mm] flex break-inside-avoid gap-[8mm] wrap-anywhere *:min-w-0 *:flex-1">
        <div>
          <p className="text-slate-500">{t("to")}</p>
          <p className="text-[11pt] font-semibold">{buyer.name}</p>
          {buyer.contactPerson && <p>{buyer.contactPerson}</p>}
          {buyer.address.map((line, index) => (
            <p key={index} className="whitespace-pre-line">
              {line}
            </p>
          ))}
          <p>{state(buyer.stateCode)}</p>
          <p>
            {[
              buyer.gstin && t("gstinLine", { gstin: buyer.gstin }),
              buyer.phone && t("phoneLine", { phone: formatPhone(buyer.phone) }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {invoice?.shipTo && (
          <div>
            <p className="text-slate-500">{t("shipTo")}</p>
            <p className="whitespace-pre-line">{invoice.shipTo}</p>
          </div>
        )}
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-y border-slate-400 bg-slate-100 text-left *:px-[1.5mm] *:py-[1.5mm] *:font-semibold">
            <th scope="col" className="w-[8mm]">{t("lineNumber")}</th>
            <th scope="col">{t("item")}</th>
            {withHsn && <th scope="col">{t("hsn")}</th>}
            <th scope="col" className="text-right">{t("qty")}</th>
            <th scope="col" className="text-right">{t("rate")}</th>
            {doc.hasDiscount && <th scope="col" className="text-right">{t("discount")}</th>}
            {doc.withGst && <th scope="col" className="text-right">{t("gst")}</th>}
            <th scope="col" className="text-right">{t("amount")}</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((line, index) => (
            <tr
              key={line.id}
              className="break-inside-avoid border-b border-slate-200 align-top *:px-[1.5mm] *:py-[1.5mm]"
            >
              <td className="text-slate-500">{index + 1}</td>
              <td className="min-w-[45mm] wrap-anywhere">
                <p className="font-medium">{line.name}</p>
                {line.description && <p className="text-[8pt] whitespace-pre-line text-slate-600">{line.description}</p>}
              </td>
              {withHsn && <td>{line.hsnCode}</td>}
              <td className="text-right whitespace-nowrap tabular-nums">
                {line.qty} {tu(line.unit)}
              </td>
              <td className="text-right whitespace-nowrap tabular-nums">{line.rate}</td>
              {doc.hasDiscount && <td className="text-right whitespace-nowrap tabular-nums">{line.discount}</td>}
              {doc.withGst && <td className="text-right whitespace-nowrap tabular-nums">{line.gstRate}%</td>}
              <td className="text-right font-medium whitespace-nowrap tabular-nums">{line.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-[4mm] flex break-inside-avoid items-start justify-between gap-[8mm]">
        <div className="grid min-w-0 flex-1 gap-[3mm]">
          {invoice && (
            <div>
              <p className="text-slate-600">{t("inWords")}</p>
              <p lang="en" className="font-medium">
                {invoice.words}
              </p>
            </div>
          )}
          {invoice && invoice.hsnSummary.length > 0 && (
            <HsnTable
              doc={doc}
              t={t}
              className="w-full border-collapse text-[8pt] tabular-nums [&_td]:px-[1mm] [&_td]:py-[0.8mm] [&_th]:px-[1mm] [&_th]:py-[0.8mm] [&_tr]:break-inside-avoid"
            />
          )}
          {invoice && seller.gstin && <p>{t("reverseCharge")}</p>}
          {doc.gstByRate.length > 0 && (
            <table className="w-full border-collapse text-[8pt] tabular-nums">
              <thead>
                <tr className="border-b border-slate-300 text-right text-slate-600 *:px-[1mm] *:py-[0.8mm] *:font-medium *:first:text-left">
                  <th scope="col">{t("gst")}</th>
                  <th scope="col">{t("taxableTotal")}</th>
                  {intra && <th scope="col">{t("cgst")}</th>}
                  <th scope="col">{intra ? t("sgst") : t("igst")}</th>
                </tr>
              </thead>
              <tbody>
                {doc.gstByRate.map((row) => (
                  <tr key={row.rate} className="text-right *:px-[1mm] *:py-[0.8mm] *:first:text-left">
                    <td>{row.rate}%</td>
                    <td>{row.taxable}</td>
                    {intra && <td>{row.cgst}</td>}
                    <td>{intra ? row.sgst : row.igst}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(seller.bank || seller.upiId) && (
            <div className="wrap-anywhere">
              <h2 className="font-semibold">{t("bank")}</h2>
              <dl>
                {seller.bank && (
                  <>
                    <Fact start label={t("accountName")} value={seller.bank.accountName} />
                    <Fact start label={t("accountNumber")} value={seller.bank.accountNumber} />
                    <Fact start label={t("bankName")} value={seller.bank.bankName} />
                    {seller.bank.ifsc && <Fact start label={t("ifsc")} value={seller.bank.ifsc} />}
                  </>
                )}
                {seller.upiId && <Fact start label={t("upi")} value={seller.upiId} />}
              </dl>
            </div>
          )}
        </div>
        <dl className="w-[78mm] shrink-0 tabular-nums">
          {totalRows(totals, doc).map((row) => (
            <div key={row.key} className="flex justify-between gap-[4mm] px-[1.5mm] py-[0.6mm]">
              <dt className="text-slate-600">{t(row.key)}</dt>
              <dd>
                {row.minus && "− "}
                {formatMoney(row.value)}
              </dd>
            </div>
          ))}
          <div className="mt-[1mm] flex items-baseline justify-between gap-[4mm] bg-slate-900 px-[1.5mm] py-[1.5mm] text-[11pt] font-bold text-white">
            <dt>{t("total")}</dt>
            <dd>{formatMoney(totals.grandTotal)}</dd>
          </div>
        </dl>
      </section>

      {(doc.notes || doc.terms) && (
        <section className="mt-[5mm] grid gap-[3mm] wrap-anywhere">
          {doc.notes && <TextBlock title={t("notesTitle")} text={doc.notes} />}
          {doc.terms && <TextBlock title={t("termsTitle")} text={doc.terms} />}
        </section>
      )}

      {invoice && (
        <section className="mt-[8mm] flex break-inside-avoid justify-end text-right">
          <div>
            <p className="font-medium">{t("forCompany", { name: seller.name })}</p>
            <p className="mt-[16mm] text-slate-600">{t("signatory")}</p>
          </div>
        </section>
      )}
    </>
  );
}

function Fact({ label, value, start = false }: { label: string; value: string; start?: boolean }) {
  return (
    <div className={cn("flex gap-[2mm]", !start && "justify-end")}>
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd className="min-w-0 font-medium">{value}</dd>
    </div>
  );
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="[orphans:3] [widows:3]">
      <h2 className="break-after-avoid font-semibold">{title}</h2>
      <p className="whitespace-pre-line text-slate-700">{text}</p>
    </div>
  );
}
