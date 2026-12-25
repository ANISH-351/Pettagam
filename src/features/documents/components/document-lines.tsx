import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import type { DocumentAmounts } from "../document";
import { TotalsList } from "./totals-list";

/**
 * The items and the totals of a document: cards on phones, a table from 768 px. It reaches to the edges
 * of the card it stands in (p-4, sm:p-5).
 */
export async function DocumentLines({ doc, locale }: { doc: DocumentAmounts; locale: AppLocale }) {
  const [t, tu] = await Promise.all([
    getTranslations({ locale, namespace: "documents" }),
    getTranslations({ locale, namespace: "units" }),
  ]);
  return (
    <>
      <ol className="-mx-4 divide-y border-y sm:-mx-5 md:hidden">
        {doc.lines.map((line, index) => (
          <li key={line.id} className="grid gap-1 px-4 py-3 sm:px-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 font-medium wrap-anywhere">
                <span className="text-muted-foreground tabular-nums">{index + 1}.</span> {line.name}
              </p>
              <p className="shrink-0 font-medium tabular-nums">{line.amount}</p>
            </div>
            <p className="text-sm tabular-nums">
              {line.qty} {tu(line.unit)} × {line.rate}
              {line.discount && ` − ${line.discount}`}
            </p>
            {line.description && <p className="text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">{line.description}</p>}
            {(line.hsnCode || doc.withGst) && (
              <p className="text-sm text-muted-foreground">
                {[line.hsnCode && t("hsnLine", { code: line.hsnCode }), doc.withGst && `${t("gst")} ${line.gstRate}%`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="-mx-5 hidden overflow-x-auto border-y md:block">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-muted-foreground">
            <tr className="*:px-2 *:py-2.5 *:font-medium *:first:pl-5 *:last:pr-5">
              <th scope="col" className="w-12">{t("lineNumber")}</th>
              <th scope="col">{t("item")}</th>
              <th scope="col" className="text-right">{t("qty")}</th>
              <th scope="col" className="text-right">{t("rate")}</th>
              {doc.hasDiscount && <th scope="col" className="text-right">{t("discount")}</th>}
              {doc.withGst && <th scope="col" className="text-right">{t("gst")}</th>}
              <th scope="col" className="text-right">{t("amount")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {doc.lines.map((line, index) => (
              <tr key={line.id} className="align-top *:px-2 *:py-3 *:first:pl-5 *:last:pr-5">
                <td className="text-muted-foreground tabular-nums">{index + 1}</td>
                <td className="min-w-48 wrap-anywhere">
                  <p className="font-medium">{line.name}</p>
                  {line.description && <p className="whitespace-pre-line text-muted-foreground">{line.description}</p>}
                  {line.hsnCode && <p className="text-muted-foreground">{t("hsnLine", { code: line.hsnCode })}</p>}
                </td>
                <td className="text-right whitespace-nowrap tabular-nums">
                  {line.qty} {tu(line.unit)}
                </td>
                <td className="text-right tabular-nums">{line.rate}</td>
                {doc.hasDiscount && <td className="text-right tabular-nums">{line.discount}</td>}
                {doc.withGst && <td className="text-right tabular-nums">{line.gstRate}%</td>}
                <td className="text-right font-medium tabular-nums">{line.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <TotalsList totals={doc.totals} tax={doc} t={t} className="md:col-start-2 md:row-start-1" />
        {doc.gstByRate.length > 0 && (
          <div className="grid content-start gap-1.5 text-sm">
            <h3 className="font-medium">{t("gstByRate")}</h3>
            <ul className="grid gap-1.5">
              {doc.gstByRate.map((row) => (
                <li key={row.rate} className="flex flex-wrap justify-between gap-x-3 tabular-nums">
                  <span className="text-muted-foreground">
                    {row.rate}% × {row.taxable}
                  </span>
                  <span>
                    {doc.taxType === "INTRA_STATE"
                      ? `${t("cgst")} ${row.cgst} + ${t("sgst")} ${row.sgst}`
                      : `${t("igst")} ${row.igst}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
