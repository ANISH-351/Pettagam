import { describe, expect, it } from "vitest";
import type { Seller } from "@/features/documents/document";
import { documentTotals } from "@/features/documents/lines";
import { docTax } from "@/features/documents/tax";
import { Prisma } from "@/generated/prisma/client";
import { billTo, copiesFor, headingOf, hsnSummary, invoiceDocument, isOutdated, sellerToKeep, warningsBefore } from "./document";

const dec = (value: string) => new Prisma.Decimal(value);
const company = {
  id: "c", name: "Sri Valli", address: "14, Kumaran Road", city: "Tiruppur", pincode: "641601", stateCode: "33",
  gstin: "33AAKFS4821M1ZX", phone: "+919000000001", email: null, bankName: null, bankAccountName: null, bankAccountNumber: null,
  bankIfsc: null, bankBranch: null, upiId: null, upiPayeeName: null, upiLinks: false, updatedAt: new Date(0), logo: null,
} satisfies Seller;
const buyer = {
  name: "Annai Garments", contactPerson: "Selvi", phone: "+919000001001", gstin: "33AAFFS5678K1ZP",
  address: "28, Khaderpet Main Road", city: "Tiruppur", pincode: "641601", stateCode: "33",
};

type Typed = { hsnCode: string | null; qty: string; rate: string; gstRate: string };
const shirt: Typed = { hsnCode: "6109", qty: "10", rate: "100", gstRate: "5" };

/** An invoice as the app saves it. */
function invoice(typed: Typed[], customer = buyer, seller: Seller = company) {
  const tax = docTax(customer, { stateCode: seller.stateCode, withGst: seller.gstin !== null, roundOffTotals: true });
  const { lines, totals } = documentTotals(
    typed.map((line) => ({ ...line, discountType: null, discountValue: null })),
    tax,
  );
  return {
    ...billTo(customer),
    number: "INV-2627-0001",
    invoiceDate: new Date("2026-12-25T00:00:00Z"),
    dueDate: new Date("2027-01-24T00:00:00Z"),
    status: "ISSUED" as "ISSUED" | "CANCELLED",
    buyerPoNumber: null, shipToAddress: null, notes: null, terms: null,
    placeOfSupply: tax.placeOfSupply,
    seller: null as unknown,
    order: null,
    items: typed.map((line, i) => ({
      id: String(i), name: `Item ${i + 1}`, description: null, unit: "PCS" as const, hsnCode: line.hsnCode,
      discountType: null, discountValue: null,
      qty: dec(line.qty), rate: dec(line.rate), gstRate: dec(line.gstRate),
      taxableAmount: dec(String(lines[i].taxableAmount)), cgstAmount: dec(String(lines[i].cgstAmount)),
      sgstAmount: dec(String(lines[i].sgstAmount)), igstAmount: dec(String(lines[i].igstAmount)), lineTotal: dec(String(lines[i].lineTotal)),
    })),
    taxType: tax.taxType,
    subTotal: dec(String(totals.subTotal)), discountTotal: dec(String(totals.discountTotal)), taxableTotal: dec(String(totals.taxableTotal)),
    cgstTotal: dec(String(totals.cgstTotal)), sgstTotal: dec(String(totals.sgstTotal)), igstTotal: dec(String(totals.igstTotal)),
    roundOff: dec(String(totals.roundOff)), grandTotal: dec(String(totals.grandTotal)),
  };
}

describe("what the paper is called, and its copies", () => {
  it("depends on the GST", () => {
    const rates = (...all: string[]) => all.map((gstRate) => ({ gstRate: dec(gstRate) }));
    expect(headingOf(rates("5", "0"), true)).toBe("taxInvoice");
    expect(headingOf(rates("0"), true)).toBe("billOfSupply");
    expect(headingOf(rates("5"), false)).toBe("invoice");
  });
  it("three for goods, two for services", () => {
    expect(copiesFor([{ hsnCode: "9988" }, { hsnCode: "6109" }], true)).toEqual(["original", "transporter", "supplierThird"]);
    expect(copiesFor([{ hsnCode: "9988" }, { hsnCode: "998391" }], true)).toEqual(["original", "supplierSecond"]);
    expect(copiesFor([{ hsnCode: null }], true)).toHaveLength(3);
    expect(copiesFor([{ hsnCode: "6109" }], false)).toEqual(["original"]);
  });
});

describe("hsnSummary", () => {
  it("adds up by code and rate, and agrees with the totals", () => {
    const { items } = invoice([shirt, { ...shirt, qty: "3" }, { ...shirt, hsnCode: "6101", gstRate: "18" }, { ...shirt, hsnCode: null }]);
    expect(hsnSummary(items).map(({ hsn, rate, taxable, cgst }) => [hsn, rate, taxable, cgst])).toEqual([
      ["6101", "18", "₹1,000.00", "₹90.00"],
      ["6109", "5", "₹1,300.00", "₹32.50"],
      [null, "5", "₹1,000.00", "₹25.00"],
    ]);
  });
});

describe("invoiceDocument", () => {
  it("says everything a GST invoice needs", () => {
    const doc = invoiceDocument(invoice([shirt]), company, true);
    expect(doc).toMatchObject({
      heading: "taxInvoice",
      number: "INV-2627-0001",
      date: "25-12-2026",
      placeOfSupply: "33",
      seller: { gstin: company.gstin, hasLogo: false },
      buyer: { name: "Annai Garments", gstin: buyer.gstin, stateCode: "33", address: ["28, Khaderpet Main Road\nTiruppur 641601"] },
      invoice: { dueDate: "24-01-2027", cancelled: false, copies: ["original", "transporter", "supplierThird"] },
      totals: { grandTotal: "1050.00", cgstTotal: "25.00", igstTotal: "0.00" },
    });
    expect(doc.invoice?.words).toBe("Rupees One Thousand Fifty Only");
  });
  it("without a GSTIN it has no tax", () => {
    const doc = invoiceDocument(invoice([shirt], buyer, { ...company, gstin: null }), { ...company, gstin: null });
    expect(doc).toMatchObject({ heading: "invoice", withGst: false, totals: { grandTotal: "1000.00" }, invoice: { hsnSummary: [] } });
  });
  it("keeps our details from the day the buyer got it", () => {
    const given = { ...invoice([shirt]), seller: JSON.parse(JSON.stringify(sellerToKeep(company))) as unknown };
    expect(invoiceDocument(given, { ...company, name: "New name", gstin: null })).toMatchObject({
      heading: "taxInvoice",
      seller: { name: "Sri Valli", gstin: company.gstin },
    });
  });
});

describe("before the buyer gets it", () => {
  it("warns about a missing HSN code, or no address on a large bill", () => {
    expect(warningsBefore(invoice([shirt]), buyer, true)).toEqual({ noHsn: [], noAddress: false });
    const small = { ...buyer, gstin: null as unknown as string, address: null as unknown as string, pincode: null as unknown as string };
    expect(warningsBefore(invoice([{ ...shirt, hsnCode: null }], small), small, true)).toEqual({ noHsn: ["Item 1"], noAddress: false });
    expect(warningsBefore(invoice([{ ...shirt, qty: "500" }], small), small, true).noAddress).toBe(true);
    expect(warningsBefore(invoice([{ ...shirt, hsnCode: null }], small), small, false)).toEqual({ noHsn: [], noAddress: false });
  });
  it("sees when customer or company are others by now", () => {
    const saved = invoice([shirt]);
    expect(isOutdated(saved, buyer, company)).toBe(false);
    expect(isOutdated(saved, { ...buyer, contactPerson: "Ravi" }, company)).toBe(false);
    expect(isOutdated(saved, { ...buyer, address: "1, New Street" }, company)).toBe(true);
    expect(isOutdated(saved, { ...buyer, gstin: "29AAGCK1234M1ZB", stateCode: "29" }, company)).toBe(true);
    expect(isOutdated(saved, buyer, { ...company, gstin: null })).toBe(true);
  });
});
