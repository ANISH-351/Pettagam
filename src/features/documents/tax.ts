import { placeOfSupply, taxTypeFor } from "@/lib/gst";
import type { TaxRules } from "./lines";

/**
 * How a document for this customer is taxed: CGST + SGST or IGST by their state, and no GST at all
 * when the company has no GSTIN (plans/06-quotations.md, Q4 and default 8). Without a customer yet,
 * the company's own state counts.
 */
export function docTax(
  customer: { gstin: string | null; stateCode: string | null } | null,
  company: { stateCode: string; withGst: boolean; roundOffTotals: boolean },
): TaxRules & { placeOfSupply: string } {
  const place = placeOfSupply({
    customerGstin: customer?.gstin,
    customerStateCode: customer?.stateCode,
    companyStateCode: company.stateCode,
  });
  return {
    placeOfSupply: place,
    taxType: taxTypeFor(company.stateCode, place),
    withGst: company.withGst,
    roundOffTotal: company.roundOffTotals,
  };
}
