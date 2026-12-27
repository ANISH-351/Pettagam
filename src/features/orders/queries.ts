import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { docItemSelect } from "@/features/documents/queries";
import { counts } from "@/features/payments/advance";
import { phoneDigits } from "@/lib/phone";
import { can } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import type { OrderListShow } from "./list-url";
import { lastDayOfWeek, OPEN_STEPS } from "./status";

// The Supervisor sees no prices (plans/07-orders.md, default 25). So a price is never read together with
// an order: getOrder() has none, and orderPrices() is only called for those who may see them.

export const ORDER_PAGE_SIZE = 20;

const listSelect = {
  id: true,
  number: true,
  status: true,
  orderDate: true,
  deliveryDate: true,
  customer: { select: { id: true, name: true, city: true, deletedAt: true } },
} satisfies Prisma.OrderSelect;

const pricedListSelect = { ...listSelect, grandTotal: true, ratesToCheck: true } satisfies Prisma.OrderSelect;

type PlainRow = Prisma.OrderGetPayload<{ select: typeof listSelect }>;
type PricedRow = Prisma.OrderGetPayload<{ select: typeof pricedListSelect }>;

/** `prices` is null for the Supervisor. */
export type OrderListRow = PlainRow & { prices: { grandTotal: PricedRow["grandTotal"]; toCheck: boolean } | null };

const priced = ({ grandTotal, ratesToCheck, ...row }: PricedRow): OrderListRow => ({
  ...row,
  prices: { grandTotal, toCheck: ratesToCheck },
});
const plain = (row: PlainRow): OrderListRow => ({ ...row, prices: null });

const OPEN: OrderStatus[] = [...OPEN_STEPS];

function shown(show: OrderListShow, today: Date): Prisma.OrderWhereInput {
  switch (show) {
    case "open":
      return { status: { in: OPEN } };
    case "week":
      return { status: { in: OPEN }, deliveryDate: { gte: today, lte: lastDayOfWeek(today) } };
    case "late":
      return { status: { in: OPEN }, deliveryDate: { lt: today } };
    case "dispatched":
      return { status: "DISPATCHED" };
    case "completed":
      return { status: "COMPLETED" };
    case "cancelled":
      return { status: "CANCELLED" };
    case "rates":
      return { ratesToCheck: true, status: { not: "CANCELLED" } };
    case "all":
      return {};
  }
}

/** Newest first. The id only settles a tie, so pages never overlap. */
const NEWEST = [{ orderDate: "desc" }, { createdAt: "desc" }, { id: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
/** What has to leave first; late ones are at the top. */
const URGENT = [{ deliveryDate: "asc" }, { createdAt: "asc" }, { id: "asc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
const BY_URGENCY: readonly OrderListShow[] = ["open", "week", "late", "rates"];

/** The number beside a chip: only where there is something to do. */
export type OrderCounts = Record<"open" | "week" | "late" | "rates", number>;

export async function listOrders(
  { db, user }: AppContext,
  filters: { q: string; show: OrderListShow },
  today: Date,
  page: number,
): Promise<{ rows: OrderListRow[]; total: number; counts: OrderCounts }> {
  const { q, show } = filters;
  // Someone who isn't shown the mobile can't look for it either.
  const digits = q && can(user.role, "customers.view") ? phoneDigits(q) : null;
  const where: Prisma.OrderWhereInput = {
    AND: [
      shown(show, today),
      // The database compares text without caring about capital letters (utf8mb4_unicode_ci).
      q
        ? {
            OR: [
              { number: { contains: q } },
              { buyerPoNumber: { contains: q } },
              { customer: { name: { contains: q } } },
              ...(can(user.role, "customers.view") ? [{ customer: { contactPerson: { contains: q } } }] : []),
              ...(digits
                ? [{ customer: { phone: { contains: digits } } }, { customer: { whatsappPhone: { contains: digits } } }]
                : []),
            ],
          }
        : {},
    ],
  };
  const list = {
    where,
    orderBy: BY_URGENCY.includes(show) ? URGENT : NEWEST,
    skip: (page - 1) * ORDER_PAGE_SIZE,
    take: ORDER_PAGE_SIZE,
  } satisfies Prisma.OrderFindManyArgs;
  const [rows, total, open, week, late, rates] = await Promise.all([
    can(user.role, "orders.viewPrices")
      ? db.order.findMany({ ...list, select: pricedListSelect }).then((found) => found.map(priced))
      : db.order.findMany({ ...list, select: listSelect }).then((found) => found.map(plain)),
    db.order.count({ where }),
    db.order.count({ where: shown("open", today) }),
    db.order.count({ where: shown("week", today) }),
    db.order.count({ where: shown("late", today) }),
    can(user.role, "orders.checkRates") ? db.order.count({ where: shown("rates", today) }) : 0,
  ]);
  return { rows, total, counts: { open, week, late, rates } };
}

// ── For Home, by the same conditions as the chips ──

export async function orderCounts(db: ScopedDb, today: Date): Promise<Pick<OrderCounts, "open" | "week" | "late">> {
  const count = (show: OrderListShow) => db.order.count({ where: shown(show, today) });
  const [open, week, late] = await Promise.all([count("open"), count("week"), count("late")]);
  return { open, week, late };
}

/** What has to leave within the week: the late ones first. */
export async function dueOrders({ db, user }: AppContext, today: Date, take: number): Promise<OrderListRow[]> {
  const list = {
    where: { OR: [shown("late", today), shown("week", today)] },
    orderBy: URGENT,
    take,
  } satisfies Prisma.OrderFindManyArgs;
  return can(user.role, "orders.viewPrices")
    ? (await db.order.findMany({ ...list, select: pricedListSelect })).map(priced)
    : (await db.order.findMany({ ...list, select: listSelect })).map(plain);
}

/** For the Orders tab of a customer's page, which the Supervisor can't open. */
export async function customerOrders(db: ScopedDb, customerId: string, take = 50): Promise<OrderListRow[]> {
  const rows = await db.order.findMany({ where: { customerId }, select: pricedListSelect, orderBy: NEWEST, take });
  return rows.map(priced);
}

/** The newest order that wasn't cancelled. */
export async function lastOrder(db: ScopedDb, customerId: string): Promise<{ id: string; orderDate: Date } | null> {
  return db.order.findFirst({
    where: { customerId, status: { not: "CANCELLED" } },
    select: { id: true, orderDate: true },
    orderBy: NEWEST,
  });
}

/** Orders that keep a customer from being deleted (default 26). */
export async function openOrders(db: ScopedDb, customerId: string): Promise<{ number: string }[]> {
  return db.order.findMany({
    where: { customerId, status: { in: OPEN } },
    select: { number: true },
    orderBy: URGENT,
  });
}

// ── One order ──

const detailSelect = {
  ...listSelect,
  customerId: true,
  quotationId: true,
  buyerPoNumber: true,
  notes: true,
  cancelReason: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  quotation: { select: { id: true, number: true, status: true } },
  items: {
    select: { id: true, itemId: true, name: true, description: true, hsnCode: true, unit: true, qty: true, invoicedQty: true },
    orderBy: { sortOrder: "asc" },
  },
} satisfies Prisma.OrderSelect;

/** Everything but the prices. */
export type OrderDetail = Prisma.OrderGetPayload<{ select: typeof detailSelect }>;

export async function getOrder(db: ScopedDb, id: string): Promise<OrderDetail | null> {
  return db.order.findUnique({ where: { id }, select: detailSelect });
}

const pricesSelect = {
  ratesToCheck: true,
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
  customer: {
    select: { id: true, name: true, city: true, phone: true, whatsappPhone: true, gstin: true, stateCode: true },
  },
  items: { orderBy: { sortOrder: "asc" }, include: { item: { select: docItemSelect } } },
  advances: { select: { amount: true, status: true } },
} satisfies Prisma.OrderSelect;

export type OrderPrices = Prisma.OrderGetPayload<{ select: typeof pricesSelect }>;

/** The amounts of an order, for the server and for those who may see them. */
export async function orderPrices(db: Pick<ScopedTx, "order">, id: string): Promise<OrderPrices> {
  return db.order.findUniqueOrThrow({ where: { id }, select: pricesSelect });
}

/** Is something of it billed? Then its customer stays, and so does what was billed. */
export const isBilled = ({ items }: Pick<OrderDetail, "items">): boolean => items.some((line) => !line.invoicedQty.isZero());

/** Is there an advance that counts? Then the customer of the order can't be changed any more. */
export const hasReceipts = ({ advances }: Pick<OrderPrices, "advances">): boolean => advances.some(counts);

/** Read from the history: the step a cancelled order was at. */
export async function stepBefore(tx: ScopedTx, id: string): Promise<unknown> {
  const last = await tx.activityLog.findFirst({
    where: { entityType: "order", entityId: id, action: "status" },
    select: { changes: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const pair = (last?.changes as { status?: unknown } | null | undefined)?.status;
  return Array.isArray(pair) && pair[1] === "CANCELLED" ? pair[0] : null;
}
