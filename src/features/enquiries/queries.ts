import "server-only";
import { cookies } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import type { EnquirySource, EnquiryStatus, Role } from "@/generated/prisma/enums";
import { findDuplicates } from "@/features/customers/queries";
import { formatDay } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/permissions";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import type { EnquiryListShow } from "./list-url";
import { NOBODY, type SameNumber } from "./same-number";
import { ENQUIRY_SOURCES, OPEN_STATUSES } from "./status";

export const ENQUIRY_PAGE_SIZE = 20;

const linkedCustomer = {
  select: { id: true, name: true, city: true, phone: true, whatsappPhone: true, deletedAt: true },
} satisfies Prisma.CustomerDefaultArgs;

const listSelect = {
  id: true,
  name: true,
  phone: true,
  requirement: true,
  source: true,
  status: true,
  lostReason: true,
  createdAt: true,
  deletedAt: true,
  customer: linkedCustomer,
  assignedTo: { select: { name: true } },
} satisfies Prisma.EnquirySelect;

export type EnquiryListRow = Prisma.EnquiryGetPayload<{ select: typeof listSelect }>;

const STATUS_OF: Partial<Record<EnquiryListShow, EnquiryStatus>> = {
  new: "NEW",
  quoted: "QUOTED",
  won: "WON",
  lost: "LOST",
};

/** New first, then Quoted, Won and Lost (the order of the enum in the database); newest first in each. */
const LIST_ORDER = [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.EnquiryOrderByWithRelationInput[];

export async function listEnquiries(
  db: ScopedDb,
  filters: { q?: string; show: "" | EnquiryListShow; userId: string },
  page: number,
): Promise<{ rows: EnquiryListRow[]; total: number }> {
  const q = filters.q?.trim();
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.EnquiryWhereInput = {
    deletedAt: filters.show === "deleted" ? { not: null } : null,
    status: filters.show ? STATUS_OF[filters.show] : undefined,
    assignedToId: filters.show === "mine" ? filters.userId : undefined,
    // The database compares text without caring about capital letters (utf8mb4_unicode_ci).
    OR: q
      ? [
          { name: { contains: q } },
          { requirement: { contains: q } },
          { customer: { name: { contains: q } } },
          ...(digits ? [{ phone: { contains: digits } }] : []),
        ]
      : undefined,
  };
  const [rows, total] = await Promise.all([
    db.enquiry.findMany({
      where,
      select: listSelect,
      orderBy: LIST_ORDER,
      skip: (page - 1) * ENQUIRY_PAGE_SIZE,
      take: ENQUIRY_PAGE_SIZE,
    }),
    db.enquiry.count({ where }),
  ]);
  return { rows, total };
}

/** For Home: what the chip "New" shows. */
export async function newEnquiries(db: ScopedDb): Promise<number> {
  return db.enquiry.count({ where: { deletedAt: null, status: STATUS_OF.new } });
}

export async function hasDeletedEnquiries(db: ScopedDb): Promise<boolean> {
  return (await db.enquiry.findFirst({ where: { deletedAt: { not: null } }, select: { id: true } })) !== null;
}

/** For the Enquiries tab of a customer's page. */
export async function customerEnquiries(db: ScopedDb, customerId: string, take = 50): Promise<EnquiryListRow[]> {
  return db.enquiry.findMany({
    where: { customerId, deletedAt: null },
    select: listSelect,
    orderBy: LIST_ORDER,
    take,
  });
}

const detailSelect = {
  ...listSelect,
  lostNote: true,
  customerId: true,
  assignedToId: true,
  assignedTo: { select: { id: true, name: true } },
  createdBy: { select: { name: true } },
} satisfies Prisma.EnquirySelect;

export type EnquiryDetail = Prisma.EnquiryGetPayload<{ select: typeof detailSelect }>;

export async function getEnquiry(db: ScopedDb, id: string): Promise<EnquiryDetail | null> {
  return db.enquiry.findUnique({ where: { id }, select: detailSelect });
}

// ── The same number again ──

/** `withDeleted`: the owner also hears about a deleted customer, to restore them. */
export async function findSameNumber(
  db: ScopedDb,
  phone: string | null,
  options: { exceptId?: string; withDeleted: boolean },
): Promise<SameNumber> {
  if (!phone) return NOBODY;
  const [customers, open] = await Promise.all([
    findDuplicates(db, { phones: [phone], gstin: null }),
    db.enquiry.findMany({
      where: {
        phone,
        status: { in: [...OPEN_STATUSES] },
        deletedAt: null,
        id: options.exceptId ? { not: options.exceptId } : undefined,
      },
      select: { id: true, name: true, status: true, createdAt: true, createdBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);
  return {
    customers: customers
      .filter((customer) => options.withDeleted || !customer.deleted)
      .map(({ id, name, city, deleted }) => ({ id, name, city, deleted })),
    open: open.map(({ createdAt, createdBy, ...enquiry }) => ({
      ...enquiry,
      date: formatDay(createdAt),
      by: createdBy?.name ?? null,
    })),
  };
}

// ── Who can take an enquiry ──

export type StaffOption = { id: string; name: string };

/** Active logins that may work on enquiries. */
export async function enquiryStaff(db: ScopedDb): Promise<StaffOption[]> {
  return db.user.findMany({
    where: { isActive: true, role: { in: [...PERMISSIONS["enquiries.manage"]] as Role[] } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

// ── Status before the current one ──

/** Read from the history: the last status change that led to `current`. */
export async function statusBefore(tx: ScopedTx, id: string, current: EnquiryStatus): Promise<unknown> {
  const last = await tx.activityLog.findFirst({
    where: { entityType: "enquiry", entityId: id, action: "status" },
    select: { changes: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const pair = (last?.changes as { status?: unknown } | null | undefined)?.status;
  return Array.isArray(pair) && pair[1] === current ? pair[0] : null;
}

// ── The source used last on this phone or computer ──

export const SOURCE_COOKIE = "enquiry_source";

export async function lastSource(): Promise<EnquirySource | ""> {
  const saved = (await cookies()).get(SOURCE_COOKIE)?.value;
  return ENQUIRY_SOURCES.find((source) => source === saved) ?? "";
}
