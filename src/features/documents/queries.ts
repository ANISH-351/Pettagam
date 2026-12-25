import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { DiscountType, Language, Unit } from "@/generated/prisma/enums";
import { cleanHsn } from "@/features/items/schemas";
import { formatDate } from "@/lib/dates";
import { gstRateText } from "@/lib/gst";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb } from "@/server/tenant";

// What the form of a quotation, an order or an invoice picks from. Everything is plain
// text, ready to be handed to the browser.

// ── Items ──

export type DocItem = {
  id: string;
  name: string;
  hsnCode: string | null;
  unit: Unit;
  gstRate: string;
  /** The rate in the Items list, "185.00". */
  rate: string | null;
  description: string | null;
  deleted: boolean;
};

export const docItemSelect = {
  id: true,
  name: true,
  hsnCode: true,
  unit: true,
  gstRate: true,
  defaultRate: true,
  description: true,
  deletedAt: true,
} satisfies Prisma.ItemSelect;

/** `withRate` is false for the Supervisor. */
export function toDocItem(
  { gstRate, defaultRate, deletedAt, ...item }: Prisma.ItemGetPayload<{ select: typeof docItemSelect }>,
  withRate: boolean,
): DocItem {
  return {
    ...item,
    gstRate: gstRateText(gstRate),
    rate: withRate ? (defaultRate?.toFixed(2) ?? null) : null,
    deleted: deletedAt !== null,
  };
}

const ITEM_RESULTS = 30;

/** Items by name, category or HSN; without a text the first ones of the list. */
export async function searchDocItems(
  db: ScopedDb,
  text: string,
  withRates: boolean,
): Promise<{ items: DocItem[]; more: boolean }> {
  const q = text.trim().slice(0, 100);
  const hsn = cleanHsn(q);
  const items = await db.item.findMany({
    where: {
      deletedAt: null,
      OR: q
        ? [
            { name: { contains: q } },
            { category: { contains: q } },
            ...(/^\d{2,8}$/.test(hsn) ? [{ hsnCode: { startsWith: hsn } }] : []),
          ]
        : undefined,
    },
    select: docItemSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: ITEM_RESULTS + 1,
  });
  return { items: items.slice(0, ITEM_RESULTS).map((item) => toDocItem(item, withRates)), more: items.length > ITEM_RESULTS };
}

export async function getDocItem(db: ScopedDb, id: string, withRate: boolean): Promise<DocItem | null> {
  const item = await db.item.findUnique({ where: { id, deletedAt: null }, select: docItemSelect });
  return item && toDocItem(item, withRate);
}

// ── Customers ──

export type DocCustomer = {
  id: string;
  name: string;
  city: string | null;
  phone: string | null;
  gstin: string | null;
  stateCode: string | null;
  /** null = the company's usual ones. */
  creditDays: number | null;
};

export const docCustomerSelect = {
  id: true,
  name: true,
  city: true,
  phone: true,
  gstin: true,
  stateCode: true,
  creditDays: true,
} satisfies Prisma.CustomerSelect;

/** The Supervisor (`full` = false) finds customers by name only, and sees name and city. */
const plainCustomerSelect = { id: true, name: true, city: true } satisfies Prisma.CustomerSelect;
const NOT_SHOWN = { phone: null, gstin: null, stateCode: null, creditDays: null };

export async function searchDocCustomers(db: ScopedDb, text: string, full: boolean): Promise<DocCustomer[]> {
  const q = text.trim().slice(0, 100);
  if (q.length < 2) return [];
  if (!full) {
    const found = await db.customer.findMany({
      where: { deletedAt: null, name: { contains: q } },
      select: plainCustomerSelect,
      orderBy: { name: "asc" },
      take: 8,
    });
    return found.map((customer) => ({ ...customer, ...NOT_SHOWN }));
  }
  const digits = phoneDigits(q);
  return db.customer.findMany({
    where: {
      deletedAt: null,
      OR: [
        { name: { contains: q } },
        { contactPerson: { contains: q } },
        ...(digits ? [{ phone: { contains: digits } }, { whatsappPhone: { contains: digits } }] : []),
      ],
    },
    select: docCustomerSelect,
    orderBy: { name: "asc" },
    take: 8,
  });
}

export async function getDocCustomer(db: ScopedDb, id: string, full: boolean): Promise<DocCustomer | null> {
  const where = { id, deletedAt: null };
  if (full) return db.customer.findUnique({ where, select: docCustomerSelect });
  const customer = await db.customer.findUnique({ where, select: plainCustomerSelect });
  return customer && { ...customer, ...NOT_SHOWN };
}

// ── The last rate a customer got ──

export type LastRate = {
  rate: string;
  discountType: DiscountType | null;
  discountValue: string | null;
  /** "12-11-2026" */
  date: string;
  number: string;
};

/** By item: what this customer was last given (plans/06-quotations.md, Q1 and default 10). */
export async function lastRates(db: ScopedDb, customerId: string): Promise<Record<string, LastRate>> {
  const rows = await db.customerItemRate.findMany({ where: { customerId } });
  return Object.fromEntries(
    rows.map((row) => [
      row.itemId,
      {
        rate: row.rate.toFixed(2),
        discountType: row.discountType,
        discountValue: row.discountValue?.toString() ?? null,
        date: formatDate(row.sourceDate),
        number: row.sourceNumber,
      },
    ]),
  );
}

// ── The company's own rules ──

export type DocCompany = {
  stateCode: string;
  /** Without a GSTIN no GST may be charged (plans/06-quotations.md, Q4). */
  withGst: boolean;
  roundOffTotals: boolean;
  quotationPrefix: string;
  orderPrefix: string;
  invoicePrefix: string;
  receiptPrefix: string;
  quoteValidityDays: number;
  followUpDays: string;
  quotationTerms: string | null;
  invoiceTerms: string | null;
  defaultCreditDays: number;
  docLanguage: Language;
};

export async function docCompany(db: ScopedDb, companyId: string): Promise<DocCompany> {
  const { gstin, ...company } = await db.company.findUniqueOrThrow({
    where: { id: companyId },
    select: {
      gstin: true,
      stateCode: true,
      roundOffTotals: true,
      quotationPrefix: true,
      orderPrefix: true,
      invoicePrefix: true,
      receiptPrefix: true,
      quoteValidityDays: true,
      followUpDays: true,
      quotationTerms: true,
      invoiceTerms: true,
      defaultCreditDays: true,
      docLanguage: true,
    },
  });
  return { ...company, withGst: gstin !== null };
}
