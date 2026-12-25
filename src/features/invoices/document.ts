import {
  addressLines,
  documentAmounts,
  sellerBlock,
  type Buyer,
  type CopyMark,
  type DocumentData,
  type HsnRow,
  type Line,
  type Seller,
  type SellerBlock,
  type Totals,
} from "@/features/documents/document";
import { amountInWords } from "@/lib/amount-in-words";
import { formatDate } from "@/lib/dates";
import { gstRateText, placeOfSupply, type TaxType } from "@/lib/gst";
import { stateCodeFromGstin } from "@/lib/gstin";
import { D, formatMoney, toDec } from "@/lib/money";

// Everything that stands on an invoice (plans/08-invoices.md, defaults 8 and 17 to 22).

/** The buyer as they are kept on the invoice: later changes to the customer don't touch it. */
export function billTo(customer: Buyer) {
  return {
    billToName: customer.name,
    billToAddress: addressLines(customer).join("\n") || null,
    billToGstin: customer.gstin,
    billToStateCode: customer.stateCode ?? (customer.gstin ? stateCodeFromGstin(customer.gstin) : null),
  };
}

/** Our own details, to be kept on the invoice from the moment the buyer has it. The logo isn't part of it. */
export function sellerToKeep(seller: Seller): SellerBlock {
  const { hasLogo, ...kept } = sellerBlock(seller);
  void hasLogo;
  return kept;
}

type Saved = ReturnType<typeof billTo> & {
  number: string;
  invoiceDate: Date;
  dueDate: Date;
  status: "ISSUED" | "CANCELLED";
  buyerPoNumber: string | null;
  shipToAddress: string | null;
  notes: string | null;
  terms: string | null;
  placeOfSupply: string | null;
  taxType: TaxType | null;
  /** SellerBlock once the buyer has the invoice; written by us, so its shape is known. */
  seller: unknown;
  order: { number: string } | null;
  items: Line[];
} & Omit<Totals, "taxType">;

/** Services have an accounting code that starts with 99; job work is one. */
const onlyServices = (items: Pick<Line, "hsnCode">[]) => items.length > 0 && items.every((line) => line.hsnCode?.startsWith("99"));

/** Three copies for goods, two for services; or only the buyer's. */
export function copiesFor(items: Pick<Line, "hsnCode">[], all: boolean): CopyMark[] {
  if (!all) return ["original"];
  return onlyServices(items) ? ["original", "supplierSecond"] : ["original", "transporter", "supplierThird"];
}

/** "Tax Invoice" when GST is charged, "Bill of Supply" when nothing on it is taxed, "Invoice" without a GSTIN. */
export function headingOf(items: Pick<Line, "gstRate">[], sellerHasGstin: boolean): "taxInvoice" | "billOfSupply" | "invoice" {
  if (!sellerHasGstin) return "invoice";
  return items.some((line) => !toDec(line.gstRate).isZero()) ? "taxInvoice" : "billOfSupply";
}

/** Taxable amount and tax by HSN code and GST rate. */
export function hsnSummary(items: Line[]): HsnRow[] {
  const groups = new Map<string, Line[]>();
  for (const line of items) {
    const key = `${line.hsnCode ?? "~"}|${gstRateText(line.gstRate).padStart(5, "0")}`;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  return [...groups]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, own]) => {
      const sum = (key: "taxableAmount" | "cgstAmount" | "sgstAmount" | "igstAmount") =>
        formatMoney(own.reduce((total, line) => total.plus(toDec(line[key])), new D(0)));
      return {
        hsn: own[0].hsnCode,
        rate: gstRateText(own[0].gstRate),
        taxable: sum("taxableAmount"),
        cgst: sum("cgstAmount"),
        sgst: sum("sgstAmount"),
        igst: sum("igstAmount"),
      };
    });
}

/** `company` is ours as it is now: used until the buyer has the invoice, and always for the logo. */
export function invoiceDocument(invoice: Saved, company: Seller, allCopies = false): DocumentData {
  const seller = { ...((invoice.seller as SellerBlock | null) ?? sellerToKeep(company)), hasLogo: company.logo !== null };
  const heading = headingOf(invoice.items, seller.gstin !== null);
  const amounts = documentAmounts(invoice.items, { ...invoice, taxType: invoice.taxType ?? "INTRA_STATE" }, seller.gstin !== null);
  const withGst = amounts.withGst && heading === "taxInvoice";
  return {
    ...amounts,
    withGst,
    gstByRate: [], // the summary by HSN code says the same
    heading,
    number: invoice.number,
    version: 1,
    date: formatDate(invoice.invoiceDate),
    validUntil: null,
    seller,
    buyer: {
      name: invoice.billToName,
      contactPerson: null,
      address: invoice.billToAddress ? [invoice.billToAddress] : [],
      stateCode: invoice.billToStateCode,
      gstin: invoice.billToGstin,
      phone: null,
    },
    placeOfSupply: invoice.placeOfSupply ?? seller.stateCode,
    notes: invoice.notes,
    terms: invoice.terms,
    invoice: {
      dueDate: formatDate(invoice.dueDate),
      orderNumber: invoice.order?.number ?? null,
      poNumber: invoice.buyerPoNumber,
      shipTo: invoice.shipToAddress,
      hsnSummary: withGst ? hsnSummary(invoice.items) : [],
      words: amountInWords(invoice.grandTotal),
      copies: copiesFor(invoice.items, allCopies),
      cancelled: invoice.status === "CANCELLED",
    },
  };
}

// ── What to look at before the buyer gets it ──

/** GST rules want name and address of a buyer without a GSTIN from this amount on. */
export const ADDRESS_FROM = 50_000;

export function warningsBefore(
  invoice: Pick<Saved, "billToGstin" | "taxableTotal" | "items">,
  /** Without a street; a town alone is no address. */
  customer: { address: string | null },
  sellerHasGstin: boolean,
) {
  if (!sellerHasGstin) return { noHsn: [], noAddress: false };
  return {
    noHsn: [...new Set(invoice.items.filter((line) => !line.hsnCode).map((line) => line.name))],
    noAddress:
      !customer.address && (invoice.billToGstin !== null || toDec(invoice.taxableTotal).greaterThanOrEqualTo(ADDRESS_FROM)),
  };
}

/** Did the customer, or our own GSTIN or state, change since the invoice was saved? Saving it again takes that over. */
export function isOutdated(
  invoice: Pick<Saved, "billToName" | "billToAddress" | "billToGstin" | "billToStateCode" | "placeOfSupply" | "taxType" | "items" | "cgstTotal" | "igstTotal">,
  customer: Buyer,
  company: { stateCode: string; gstin: string | null },
): boolean {
  const now = billTo(customer);
  if ((Object.keys(now) as (keyof typeof now)[]).some((key) => now[key] !== invoice[key])) return true;
  const place = placeOfSupply({ customerGstin: customer.gstin, customerStateCode: customer.stateCode, companyStateCode: company.stateCode });
  if (place !== invoice.placeOfSupply || (place === company.stateCode) !== (invoice.taxType === "INTRA_STATE")) return true;
  const taxable = invoice.items.some((line) => !toDec(line.gstRate).isZero() && !toDec(line.taxableAmount).isZero());
  const taxed = !toDec(invoice.cgstTotal).isZero() || !toDec(invoice.igstTotal).isZero();
  return taxable && taxed !== (company.gstin !== null);
}
