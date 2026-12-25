import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Unit } from "@/generated/prisma/enums";
import { gstRateText } from "@/lib/gst";
import { nameKey, singleSpaces } from "@/lib/text";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import { cleanHsn } from "./schemas";

export const ITEM_PAGE_SIZE = 20;

export type ItemListFilters = {
  /** Search text: name, HSN or category. */
  q?: string;
  category?: string;
  /** The "No HSN" chip. */
  noHsn?: boolean;
  /** The owner's "Deleted" chip. */
  deleted?: boolean;
};

export type ItemListRow = {
  id: string;
  name: string;
  hsnCode: string | null;
  unit: Unit;
  gstRate: string;
  /** Missing (not only empty) for roles that may not see rates. */
  defaultRate?: string | null;
  category: string | null;
  description: string | null;
  deleted: boolean;
};

/** `withRates` false = the rates aren't even read, so they can't reach the Supervisor's phone. */
export async function listItems(
  db: ScopedDb,
  filters: ItemListFilters,
  page: number,
  withRates: boolean,
): Promise<{ rows: ItemListRow[]; total: number }> {
  const q = filters.q?.trim();
  const hsn = q ? cleanHsn(q) : "";
  const where: Prisma.ItemWhereInput = {
    deletedAt: filters.deleted ? { not: null } : null,
    category: filters.category || undefined,
    hsnCode: filters.noHsn ? null : undefined,
    // The database compares text without caring about capital letters (utf8mb4_unicode_ci).
    OR: q
      ? [
          { name: { contains: q } },
          { category: { contains: q } },
          ...(/^\d{2,8}$/.test(hsn) ? [{ hsnCode: { startsWith: hsn } }] : []),
        ]
      : undefined,
  };
  const [items, total] = await Promise.all([
    db.item.findMany({
      where,
      select: {
        id: true,
        name: true,
        hsnCode: true,
        unit: true,
        gstRate: true,
        defaultRate: withRates,
        category: true,
        description: true,
        deletedAt: true,
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (page - 1) * ITEM_PAGE_SIZE,
      take: ITEM_PAGE_SIZE,
    }),
    db.item.count({ where }),
  ]);
  const rows = items.map(({ deletedAt, gstRate, defaultRate, ...item }) => ({
    ...item,
    gstRate: gstRateText(gstRate),
    ...(withRates ? { defaultRate: defaultRate?.toFixed(2) ?? null } : {}),
    deleted: deletedAt !== null,
  }));
  return { rows, total };
}

/** The most-used categories of items that aren't deleted, for the filter chips and the suggestions. */
export async function itemCategories(db: ScopedDb | ScopedTx, take = 200): Promise<string[]> {
  const groups = await db.item.groupBy({
    by: ["category"],
    where: { deletedAt: null, category: { not: null } },
    _count: { category: true },
    orderBy: [{ _count: { category: "desc" } }, { category: "asc" }],
    take,
  });
  return groups.flatMap((group) => (group.category ? [group.category] : []));
}

/** HSN codes this company already uses, most used first, for the suggestions. */
export async function usedHsnCodes(db: ScopedDb, take = 100): Promise<string[]> {
  const groups = await db.item.groupBy({
    by: ["hsnCode"],
    where: { deletedAt: null, hsnCode: { not: null } },
    _count: { hsnCode: true },
    orderBy: [{ _count: { hsnCode: "desc" } }, { hsnCode: "asc" }],
    take,
  });
  return groups.flatMap((group) => (group.hsnCode ? [group.hsnCode] : []));
}

/** Which special chips the list needs. */
export async function itemChips(db: ScopedDb, canDelete: boolean): Promise<{ noHsn: boolean; deleted: boolean }> {
  const [withoutHsn, deleted] = await Promise.all([
    db.item.findFirst({ where: { deletedAt: null, hsnCode: null }, select: { id: true } }),
    canDelete ? db.item.findFirst({ where: { deletedAt: { not: null } }, select: { id: true } }) : null,
  ]);
  return { noHsn: withoutHsn !== null, deleted: deleted !== null };
}

/** Not used in any customer rate, quotation, order or bill. */
export const UNUSED_ITEM = {
  customerRates: { none: {} },
  quotationItems: { none: {} },
  orderItems: { none: {} },
  invoiceItems: { none: {} },
} satisfies Prisma.ItemWhereInput;

const itemSelect = {
  id: true,
  name: true,
  hsnCode: true,
  unit: true,
  gstRate: true,
  defaultRate: true,
  category: true,
  description: true,
  deletedAt: true,
} satisfies Prisma.ItemSelect;

export type ItemDetail = Prisma.ItemGetPayload<{ select: typeof itemSelect }>;

export async function getItem(db: ScopedDb, id: string): Promise<ItemDetail | null> {
  return db.item.findUnique({ where: { id }, select: itemSelect });
}

/** Once an item is in a document, its unit stays (plans/03-items.md, default 8). */
export async function isItemUsed(db: ScopedDb | ScopedTx, id: string): Promise<boolean> {
  return (await db.item.findFirst({ where: { id, ...UNUSED_ITEM }, select: { id: true } })) === null;
}

export type SameNameItem = { id: string; name: string; deleted: boolean };

/** The item that already has this name (capitals and extra spaces ignored); one in use before a deleted one. */
export async function findSameName(
  db: ScopedDb | ScopedTx,
  name: string,
  options: { exceptId?: string; withDeleted?: boolean } = {},
): Promise<SameNameItem | null> {
  const wanted = nameKey(name);
  if (!wanted) return null;
  // The database also calls "Café" and "Cafe" equal; nameKey() has the last word.
  const items = await db.item.findMany({
    where: {
      name: singleSpaces(name),
      id: options.exceptId ? { not: options.exceptId } : undefined,
      deletedAt: options.withDeleted ? undefined : null,
    },
    select: { id: true, name: true, deletedAt: true },
    orderBy: { updatedAt: "desc" },
  });
  const same = items.filter((item) => nameKey(item.name) === wanted);
  const found = same.find((item) => !item.deletedAt) ?? same[0];
  return found ? { id: found.id, name: found.name, deleted: found.deletedAt !== null } : null;
}
