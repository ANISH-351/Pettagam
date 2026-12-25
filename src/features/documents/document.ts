import type { Prisma } from "@/generated/prisma/client";
import type { Unit } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/dates";
import { gstRateText, type TaxType } from "@/lib/gst";
import { D, formatMoney, toDec } from "@/lib/money";
import { formatQty } from "@/lib/quantity";
import type { TotalAmounts } from "./components/totals-list";
import { chargesGst, discountText } from "./lines";

// Everything that stands on a quotation or an invoice, ready to be shown: on its page, on the buyer's page
// and in the PDF. Labels are not in here, because they follow the reader's language.

export const sellerSelect = {
  id: true,
  name: true,
  address: true,
  city: true,
  pincode: true,
  stateCode: true,
  gstin: true,
  phone: true,
  email: true,
  bankName: true,
  bankAccountName: true,
  bankAccountNumber: true,
  bankIfsc: true,
  bankBranch: true,
  upiId: true,
  upiPayeeName: true,
  upiLinks: true,
  updatedAt: true,
  logo: { select: { updatedAt: true } },
} satisfies Prisma.CompanySelect;

export type Seller = Prisma.CompanyGetPayload<{ select: typeof sellerSelect }>;

export type Buyer = {
  name: string;
  contactPerson: string | null;
  phone: string | null;
  gstin: string | null;
  address: string | null;
  city: string | null;
  pincode: string | null;
  stateCode: string | null;
};

export type Line = {
  id: string;
  name: string;
  description: string | null;
  hsnCode: string | null;
  unit: Unit;
} & Record<
  "qty" | "rate" | "gstRate" | "taxableAmount" | "cgstAmount" | "sgstAmount" | "igstAmount" | "lineTotal",
  Prisma.Decimal
> & { discountType: "PERCENT" | "AMOUNT" | null; discountValue: Prisma.Decimal | null };

export type Totals = { taxType: TaxType } & Record<keyof TotalAmounts, Prisma.Decimal>;

type Version = {
  revision: number;
  quoteDate: Date;
  validUntil: Date | null;
  placeOfSupply: string;
  notes: string | null;
  terms: string | null;
  items: Line[];
} & Totals;

export type DocumentAmounts = ReturnType<typeof documentAmounts>;

/** Our own details as they are printed. An invoice keeps its own copy of them (features/invoices/document.ts). */
export type SellerBlock = Omit<ReturnType<typeof sellerBlock>, "hasLogo">;

export type HsnRow = {
  hsn: string | null;
  rate: string;
  taxable: string;
  cgst: string;
  sgst: string;
  igst: string;
};

/** Who gets each printed copy of an invoice (GST rules, plans/08-invoices.md, default 20). */
export type CopyMark = "original" | "transporter" | "supplierThird" | "supplierSecond";

/** What only an invoice has. */
export type InvoicePart = {
  dueDate: string;
  orderNumber: string | null;
  poNumber: string | null;
  shipTo: string | null;
  hsnSummary: HsnRow[];
  /** The total in words. */
  words: string;
  copies: CopyMark[];
  cancelled: boolean;
};

export type DocumentData = DocumentAmounts & {
  heading: "quotation" | "taxInvoice" | "billOfSupply" | "invoice";
  number: string;
  version: number;
  date: string;
  validUntil: string | null;
  seller: SellerBlock & { hasLogo: boolean };
  buyer: {
    name: string;
    contactPerson: string | null;
    address: string[];
    stateCode: string | null;
    gstin: string | null;
    phone: string | null;
  };
  placeOfSupply: string;
  notes: string | null;
  terms: string | null;
  invoice: InvoicePart | null;
};

/** The lines and totals of a saved document, ready to be shown (components/document-lines.tsx). */
export function documentAmounts(items: Line[], totals: Totals, companyHasGstin: boolean) {
  const hasTax = ![totals.cgstTotal, totals.sgstTotal, totals.igstTotal].every((amount) => amount.isZero());
  const withGst = chargesGst(items) && (hasTax || companyHasGstin);
  return {
    taxType: totals.taxType,
    withGst,
    lines: items.map((line) => ({
      id: line.id,
      name: line.name,
      description: line.description,
      hsnCode: line.hsnCode,
      unit: line.unit,
      qty: formatQty(line.qty),
      rate: formatMoney(line.rate),
      discount: discountText(line.discountType, line.discountValue),
      gstRate: gstRateText(line.gstRate),
      amount: formatMoney(line.taxableAmount),
    })),
    hasDiscount: !totals.discountTotal.isZero(),
    totals: {
      subTotal: totals.subTotal.toFixed(2),
      discountTotal: totals.discountTotal.toFixed(2),
      taxableTotal: totals.taxableTotal.toFixed(2),
      cgstTotal: totals.cgstTotal.toFixed(2),
      sgstTotal: totals.sgstTotal.toFixed(2),
      igstTotal: totals.igstTotal.toFixed(2),
      roundOff: totals.roundOff.toFixed(2),
      grandTotal: totals.grandTotal.toFixed(2),
    },
    gstByRate: withGst ? gstByRate(items) : [],
  };
}

export const addressLines = ({ address, city, pincode }: Pick<Buyer, "address" | "city" | "pincode">) =>
  [address, [city, pincode].filter(Boolean).join(" ")].filter((line): line is string => Boolean(line));

export function sellerBlock(seller: Seller) {
  return {
    name: seller.name,
    address: addressLines(seller),
    stateCode: seller.stateCode,
    gstin: seller.gstin,
    phone: seller.phone,
    email: seller.email,
    hasLogo: seller.logo !== null,
    bank:
      seller.bankAccountNumber && seller.bankName
        ? {
            accountName: seller.bankAccountName ?? seller.name,
            accountNumber: seller.bankAccountNumber,
            bankName: [seller.bankName, seller.bankBranch].filter(Boolean).join(", "),
            ifsc: seller.bankIfsc,
          }
        : null,
    upiId: seller.upiId,
  };
}

export function quotationDocument(number: string, version: Version, buyer: Buyer, seller: Seller): DocumentData {
  return {
    ...documentAmounts(version.items, version, seller.gstin !== null),
    heading: "quotation",
    invoice: null,
    number,
    version: version.revision,
    date: formatDate(version.quoteDate),
    validUntil: version.validUntil && formatDate(version.validUntil),
    seller: sellerBlock(seller),
    buyer: {
      name: buyer.name,
      contactPerson: buyer.contactPerson === buyer.name ? null : buyer.contactPerson,
      address: addressLines(buyer),
      stateCode: buyer.stateCode,
      gstin: buyer.gstin,
      phone: buyer.phone,
    },
    placeOfSupply: version.placeOfSupply,
    notes: version.notes,
    terms: version.terms,
  };
}

/** What each GST rate adds up to; only worth showing when there is more than one. */
function gstByRate(lines: Line[]) {
  const rates = [...new Set(lines.map((line) => gstRateText(line.gstRate)))].sort((a, b) => Number(a) - Number(b));
  if (rates.length < 2) return [];
  return rates.map((rate) => {
    const own = lines.filter((line) => gstRateText(line.gstRate) === rate);
    const sum = (key: "taxableAmount" | "cgstAmount" | "sgstAmount" | "igstAmount") =>
      formatMoney(own.reduce((total, line) => total.plus(toDec(line[key])), new D(0)));
    return {
      rate,
      taxable: sum("taxableAmount"),
      cgst: sum("cgstAmount"),
      sgst: sum("sgstAmount"),
      igst: sum("igstAmount"),
    };
  });
}
