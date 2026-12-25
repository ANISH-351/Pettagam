import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, startOfDayIST } from "@/lib/dates";
import type { ScopedDb } from "@/server/tenant";

export const ACTIVITY_PAGE_SIZE = 20;

const activitySelect = {
  id: true,
  createdAt: true,
  action: true,
  entityType: true,
  entityId: true,
  entityLabel: true,
  changes: true,
  user: { select: { name: true } },
} satisfies Prisma.ActivityLogSelect;

export type ActivityRow = Prisma.ActivityLogGetPayload<{ select: typeof activitySelect }>;

export type ActivityFilters = {
  userId?: string;
  entityType?: string;
  /** Business dates (India calendar days), both included. */
  from?: Date;
  to?: Date;
};

export async function listActivity(
  db: ScopedDb,
  filters: ActivityFilters,
  page: number,
): Promise<{ rows: ActivityRow[]; total: number }> {
  const where: Prisma.ActivityLogWhereInput = {
    userId: filters.userId,
    entityType: filters.entityType,
    createdAt: {
      gte: filters.from ? startOfDayIST(filters.from) : undefined,
      lt: filters.to ? startOfDayIST(addDays(filters.to, 1)) : undefined,
    },
  };
  const [rows, total] = await Promise.all([
    db.activityLog.findMany({
      where,
      select: activitySelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * ACTIVITY_PAGE_SIZE,
      take: ACTIVITY_PAGE_SIZE,
    }),
    db.activityLog.count({ where }),
  ]);
  return { rows, total };
}

/** The latest entries about one record, for the "History" panel on its page. */
export async function entityHistory(
  db: ScopedDb,
  entityType: string,
  entityId: string,
  take = 10,
): Promise<ActivityRow[]> {
  return db.activityLog.findMany({
    where: { entityType, entityId },
    select: activitySelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
}
