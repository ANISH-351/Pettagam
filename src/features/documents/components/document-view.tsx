import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { formatPhone } from "@/lib/phone";
import { isStateCode } from "@/lib/states";
import { cn } from "@/lib/utils";
import type { DocumentData } from "../document";
import { DocumentLines } from "./document-lines";
import { HsnTable } from "./hsn-table";

/**
 * A quotation or an invoice on the screen, for staff and for the buyer: cards on phones, a table from 768 px.
 * (The PDF has its own A4 layout: print-layout.tsx.)
 */
export async function DocumentView({ doc, locale }: { doc: DocumentData; locale: AppLocale }) {
  const [t, ts] = await Promise.all([
    getTranslations({ locale, namespace: "documents" }),
    getTranslations({ locale, namespace: "states" }),
  ]);
  const { buyer, invoice } = doc;
  const state = (code: string | null) => (isStateCode(code) ? ts(code) : null);
  const placeNote = doc.withGst ? state(doc.placeOfSupply) : null;

  return (
    <div className="grid grid-cols-1 gap-5 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5" lang={locale}>
      {invoice && <h2 className="font-semibold">{t(doc.heading)}</h2>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-sm text-muted-foreground">{t("to")}</p>
          <p className="font-semibold">{buyer.name}</p>
          <div className="text-sm">
            {buyer.contactPerson && <p>{buyer.contactPerson}</p>}
            {buyer.address.map((line, index) => (
              <p key={index} className="whitespace-pre-line">
                {line}
              </p>
            ))}
            {invoice && state(buyer.stateCode) && <p>{t("stateLine", { state: state(buyer.stateCode)!, code: buyer.stateCode! })}</p>}
            {buyer.gstin && <p>{t("gstinLine", { gstin: buyer.gstin })}</p>}
            {buyer.phone && <p>{t("phoneLine", { phone: formatPhone(buyer.phone) })}</p>}
          </div>
          {invoice?.shipTo && (
            <div className="mt-3 text-sm">
              <p className="text-muted-foreground">{t("shipTo")}</p>
              <p className="whitespace-pre-line">{invoice.shipTo}</p>
            </div>
          )}
        </div>
        <dl className="grid content-start gap-1 text-sm sm:justify-self-end">
          <Fact label={t("date")} value={doc.date} />
          {doc.validUntil && <Fact label={t("validUntil")} value={doc.validUntil} />}
          {invoice && (
            <>
              <Fact label={t("dueDate")} value={invoice.dueDate} />
              {invoice.orderNumber && <Fact label={t("orderNumber")} value={invoice.orderNumber} />}
              {invoice.poNumber && <Fact label={t("poNumber")} value={invoice.poNumber} />}
            </>
          )}
          {placeNote && <Fact label={t("placeOfSupply")} value={placeNote} />}
        </dl>
      </div>

      <DocumentLines doc={doc} locale={locale} />

      {invoice && (
        <div className="grid gap-3 text-sm">
          <p lang="en" className="font-medium wrap-anywhere">
            {invoice.words}
          </p>
          {invoice.hsnSummary.length > 0 && (
            <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5" tabIndex={0} role="group" aria-label={t("hsnSummary")}>
              <HsnTable doc={doc} t={t} className="w-full border-collapse tabular-nums [&_td]:py-1.5 [&_td]:pl-4 [&_th]:py-1.5 [&_th]:pl-4 [&_tr>*:first-child]:pl-0" />
            </div>
          )}
          {doc.seller.gstin && <p className="text-muted-foreground">{t("reverseCharge")}</p>}
        </div>
      )}

      {(doc.notes || doc.terms || doc.seller.bank || doc.seller.upiId) && (
        <div className="grid gap-4 border-t pt-4 text-sm md:grid-cols-2">
          {doc.notes && <TextBlock title={t("notesTitle")} text={doc.notes} />}
          {doc.terms && <TextBlock title={t("termsTitle")} text={doc.terms} />}
          {(doc.seller.bank || doc.seller.upiId) && (
            <div className="grid content-start gap-1">
              <h3 className="font-medium">{t("bank")}</h3>
              <dl className="grid gap-0.5">
                {doc.seller.bank && (
                  <>
                    <Fact label={t("accountName")} value={doc.seller.bank.accountName} />
                    <Fact label={t("accountNumber")} value={doc.seller.bank.accountNumber} />
                    <Fact label={t("bankName")} value={doc.seller.bank.bankName} />
                    {doc.seller.bank.ifsc && <Fact label={t("ifsc")} value={doc.seller.bank.ifsc} />}
                  </>
                )}
                {doc.seller.upiId && <Fact label={t("upi")} value={doc.seller.upiId} />}
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Fact({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-2", className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere">{value}</dd>
    </div>
  );
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid content-start gap-1">
      <h3 className="font-medium">{title}</h3>
      <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">{text}</p>
    </div>
  );
}
