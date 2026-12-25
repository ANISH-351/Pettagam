import { cn } from "@/lib/utils";
import type { DocumentData } from "../document";

type Label = "hsn" | "gst" | "taxableTotal" | "cgst" | "sgst" | "igst";

/** Taxable amount and GST by HSN code and rate: on the screen and on paper. */
export function HsnTable({ doc, t, className }: { doc: DocumentData; t: (key: Label) => string; className?: string }) {
  const intra = doc.taxType === "INTRA_STATE";
  return (
    <table className={cn("text-right whitespace-nowrap [&_tr>*:first-child]:text-left", className)}>
      <thead>
        <tr className="border-b [&>th]:font-medium [&>th]:text-muted-foreground">
          <th scope="col">{t("hsn")}</th>
          <th scope="col">{t("gst")}</th>
          <th scope="col">{t("taxableTotal")}</th>
          {intra && <th scope="col">{t("cgst")}</th>}
          <th scope="col">{t(intra ? "sgst" : "igst")}</th>
        </tr>
      </thead>
      <tbody>
        {doc.invoice?.hsnSummary.map((row) => (
          <tr key={`${row.hsn}|${row.rate}`}>
            <td>{row.hsn ?? "–"}</td>
            <td>{row.rate}%</td>
            <td>{row.taxable}</td>
            {intra && <td>{row.cgst}</td>}
            <td>{intra ? row.sgst : row.igst}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
