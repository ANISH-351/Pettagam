import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { docItemSelect } from "@/features/documents/queries";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb } from "@/server/tenant";
import type { QuoteListShow } from "./list-url";

export const QUOTE_PAGE_SIZE = 20;

const listSelect = {
  id: true,
  number: true,
  status: true,
  currentRevision: true,
  quoteDate: true,
  validUntil: true,
  grandTotal: true,
  lostReason: true,
  customer: { select: { id: true, name: true, city: true, phone: true, whatsappPhone: true, deletedAt: true } },
} satisfies Prisma.QuotationSelect;

export type QuoteListRow = Prisma.QuotationGetPayload<{ select: typeof listSelect }>;

/** Newest first. The id only settles a tie, so pages never overlap. */
const NEWEST = [{ quoteDate: "desc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.QuotationOrderByWithRelationInput[];

function shown(show: "" | QuoteListShow, userId: string, today: Date): Prisma.QuotationWhereInput {
  switch (show) {
    case "":
      return {};
    case "draft":
      return { status: "DRAFT" };
    case "sent":
      return { status: "SENT", OR: [{ validUntil: null }, { validUntil: { gte: today } }] };
    case "expired":
      return { status: "SENT", validUntil: { lt: today } };
    case "won":
      return { status: "WON" };
    case "lost":
      return { status: "LOST" };
    case "mine":
      return { createdById: userId };
  }
}

export async function listQuotations(
  db: ScopedDb,
  filters: { q: string; show: "" | QuoteListShow; userId: string },
  today: Date,
  page: number,
): Promise<{ rows: QuoteListRow[]; total: number }> {
  const { q } = filters;
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.QuotationWhereInput = {
    AND: [
      shown(filters.show, filters.userId, today),
      // The database compares text without caring about capital letters (utf8mb4_unicode_ci).
      q
        ? {
            OR: [
              { number: { contains: q } },
              { customer: { name: { contains: q } } },
              { customer: { contactPerson: { contains: q } } },
              ...(digits
                ? [{ customer: { phone: { contains: digits } } }, { customer: { whatsappPhone: { contains: digits } } }]
                : []),
            ],
          }
        : {},
    ],
  };
  const [rows, total] = await Promise.all([
    db.quotation.findMany({
      where,
      select: listSelect,
      orderBy: NEWEST,
      skip: (page - 1) * QUOTE_PAGE_SIZE,
      take: QUOTE_PAGE_SIZE,
    }),
    db.quotation.count({ where }),
  ]);
  return { rows, total };
}

/** For Home, by the same conditions as the chips. */
export async function quoteCounts(db: ScopedDb, today: Date): Promise<{ sent: number; expired: number }> {
  const count = (show: QuoteListShow) => db.quotation.count({ where: shown(show, "", today) });
  const [sent, expired] = await Promise.all([count("sent"), count("expired")]);
  return { sent, expired };
}

/** For the Quotations tab of a customer's page. */
export async function customerQuotations(db: ScopedDb, customerId: string, take = 50): Promise<QuoteListRow[]> {
  return db.quotation.findMany({ where: { customerId }, select: listSelect, orderBy: NEWEST, take });
}

/** The quotations made from an enquiry, for its page. */
export async function enquiryQuotations(db: ScopedDb, enquiryId: string): Promise<QuoteListRow[]> {
  return db.quotation.findMany({ where: { enquiryId }, select: listSelect, orderBy: NEWEST, take: 20 });
}

const versionSelect = {
  id: true,
  revision: true,
  quoteDate: true,
  validUntil: true,
  language: true,
  notes: true,
  terms: true,
  sentAt: true,
  createdAt: true,
  createdBy: { select: { name: true } },
  taxType: true,
  placeOfSupply: true,
  subTotal: true,
  discountTotal: true,
  taxableTotal: true,
  cgstTotal: true,
  sgstTotal: true,
  igstTotal: true,
  roundOff: true,
  grandTotal: true,
  items: { orderBy: { sortOrder: "asc" }, include: { item: { select: docItemSelect } } },
} satisfies Prisma.QuotationVersionSelect;

export type QuoteVersion = Prisma.QuotationVersionGetPayload<{ select: typeof versionSelect }>;

const detailSelect = {
  ...listSelect,
  customerId: true,
  enquiryId: true,
  sentAt: true,
  closedAt: true,
  lostNote: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  customer: {
    select: {
      id: true,
      name: true,
      contactPerson: true,
      phone: true,
      whatsappPhone: true,
      gstin: true,
      address: true,
      city: true,
      pincode: true,
      stateCode: true,
      deletedAt: true,
      updatedAt: true,
    },
  },
  enquiry: { select: { id: true, name: true, requirement: true, deletedAt: true } },
  orders: { select: { id: true, number: true, status: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
  versions: { select: versionSelect, orderBy: { revision: "asc" } },
} satisfies Prisma.QuotationSelect;

export type QuoteDetail = Prisma.QuotationGetPayload<{ select: typeof detailSelect }>;

export async function getQuotation(db: ScopedDb, id: string): Promise<QuoteDetail | null> {
  return db.quotation.findUnique({ where: { id }, select: detailSelect });
}

/** The version that is being written or was sent last; every quotation has one. */
export function currentVersion(quotation: Pick<QuoteDetail, "currentRevision" | "versions">): QuoteVersion {
  const { versions, currentRevision } = quotation;
  return versions.find((version) => version.revision === currentRevision) ?? versions[versions.length - 1];
}
