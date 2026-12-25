import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Language } from "@/generated/prisma/enums";
import { phoneDigits } from "@/lib/phone";
import { HOME_STATE_CODE } from "@/lib/states";
import type { ScopedDb } from "@/server/tenant";

export const CUSTOMER_PAGE_SIZE = 20;

export type CustomerListFilters = {
  /** Search text: name, contact person, city, GSTIN or any part of a mobile number. */
  q?: string;
  tag?: string;
  /** The owner's "Deleted" chip. */
  deleted?: boolean;
  /** Only customers with open bills, or with one past its due date `today`. */
  dues?: "open" | "overdue";
  today?: Date;
};

const listSelect = {
  id: true,
  name: true,
  contactPerson: true,
  city: true,
  phone: true,
  whatsappPhone: true,
  deletedAt: true,
  tags: { select: { name: true }, orderBy: { name: "asc" } },
} satisfies Prisma.CustomerSelect;

export type CustomerListRow = Prisma.CustomerGetPayload<{ select: typeof listSelect }>;

export async function listCustomers(
  db: ScopedDb,
  filters: CustomerListFilters,
  page: number,
): Promise<{ rows: CustomerListRow[]; total: number }> {
  const q = filters.q?.trim();
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.CustomerWhereInput = {
    deletedAt: filters.deleted ? { not: null } : null,
    tags: filters.tag ? { some: { name: filters.tag } } : undefined,
    invoices: filters.dues
      ? { some: { status: "ISSUED", balanceDue: { gt: 0 }, dueDate: filters.dues === "overdue" ? { lt: filters.today } : undefined } }
      : undefined,
    // The database compares text without caring about capital letters (utf8mb4_unicode_ci).
    OR: q
      ? [
          { name: { contains: q } },
          { contactPerson: { contains: q } },
          { city: { contains: q } },
          { gstin: { contains: q.replace(/\s/g, "") } },
          ...(digits ? [{ phone: { contains: digits } }, { whatsappPhone: { contains: digits } }] : []),
        ]
      : undefined,
  };
  const [rows, total] = await Promise.all([
    db.customer.findMany({
      where,
      select: listSelect,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (page - 1) * CUSTOMER_PAGE_SIZE,
      take: CUSTOMER_PAGE_SIZE,
    }),
    db.customer.count({ where }),
  ]);
  return { rows, total };
}

/** The most-used tags of customers that aren't deleted, for the filter chips and the tag suggestions. */
export async function customerTags(db: ScopedDb, take = 200): Promise<{ name: string; count: number }[]> {
  const groups = await db.customerTag.groupBy({
    by: ["name"],
    where: { customer: { deletedAt: null } },
    _count: { name: true },
    orderBy: [{ _count: { name: "desc" } }, { name: "asc" }],
    take,
  });
  return groups.map((group) => ({ name: group.name, count: group._count.name }));
}

export async function hasDeletedCustomers(db: ScopedDb): Promise<boolean> {
  return (await db.customer.count({ where: { deletedAt: { not: null } } })) > 0;
}

const detailSelect = {
  id: true,
  name: true,
  contactPerson: true,
  phone: true,
  whatsappPhone: true,
  email: true,
  gstin: true,
  address: true,
  city: true,
  pincode: true,
  stateCode: true,
  creditLimit: true,
  creditDays: true,
  notes: true,
  importBatchId: true,
  deletedAt: true,
  createdAt: true,
  createdBy: { select: { name: true } },
  tags: { select: { name: true }, orderBy: { name: "asc" } },
} satisfies Prisma.CustomerSelect;

export type CustomerDetail = Prisma.CustomerGetPayload<{ select: typeof detailSelect }>;

export async function getCustomer(db: ScopedDb, id: string): Promise<CustomerDetail | null> {
  return db.customer.findUnique({ where: { id }, select: detailSelect });
}

export type DuplicateMatch = {
  id: string;
  name: string;
  city: string | null;
  deleted: boolean;
  /** What matched: the mobile / WhatsApp number, or the GSTIN. */
  reason: "phone" | "gstin";
};

/**
 * Other customers with the same mobile (as their phone or WhatsApp number) or the same GSTIN.
 * Deleted customers are included, so the screen can offer to restore one instead.
 */
export async function findDuplicates(
  db: ScopedDb,
  input: { phones: (string | null)[]; gstin: string | null; exceptId?: string },
): Promise<DuplicateMatch[]> {
  const phones = [...new Set(input.phones.filter((phone): phone is string => !!phone))];
  const or: Prisma.CustomerWhereInput[] = [];
  if (phones.length > 0) or.push({ phone: { in: phones } }, { whatsappPhone: { in: phones } });
  if (input.gstin) or.push({ gstin: input.gstin });
  if (or.length === 0) return [];

  const rows = await db.customer.findMany({
    where: { OR: or, id: input.exceptId ? { not: input.exceptId } : undefined },
    select: { id: true, name: true, city: true, phone: true, whatsappPhone: true, gstin: true, deletedAt: true },
    orderBy: [{ deletedAt: "asc" }, { name: "asc" }],
    take: 5,
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    deleted: row.deletedAt !== null,
    reason:
      (row.phone && phones.includes(row.phone)) || (row.whatsappPhone && phones.includes(row.whatsappPhone))
        ? "phone"
        : "gstin",
  }));
}

/** What a new customer starts with: the company's state and its default credit days; and its language for documents. */
export async function customerDefaults(
  db: ScopedDb,
  companyId: string,
): Promise<{ stateCode: string; creditDays: number; docLanguage: Language }> {
  const company = await db.company.findUnique({
    where: { id: companyId },
    select: { stateCode: true, defaultCreditDays: true, docLanguage: true },
  });
  return { stateCode: company?.stateCode ?? HOME_STATE_CODE, creditDays: company?.defaultCreditDays ?? 30, docLanguage: company?.docLanguage ?? "EN" };
}
