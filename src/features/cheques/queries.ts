import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, formatDate, toISODate } from "@/lib/dates";
import { toDec, type Dec } from "@/lib/money";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb } from "@/server/tenant";
import type { ChequeListShow } from "./list-url";
import { MAX_DAYS_AHEAD, oldestValid, WEEK } from "./steps";

// ── The list ──

export const CHEQUE_PAGE_SIZE = 20;

const listSelect = {
  id: true,
  paymentId: true,
  chequeNumber: true,
  bankName: true,
  chequeDate: true,
  amount: true,
  status: true,
  depositedOn: true,
  clearedOn: true,
  bouncedOn: true,
  bounceReason: true,
  customer: { select: { id: true, name: true, deletedAt: true } },
  payment: {
    select: {
      number: true,
      status: true,
      paymentDate: true,
      order: { select: { number: true } },
      allocations: { select: { invoice: { select: { number: true } } }, orderBy: { invoice: { invoiceDate: "asc" } } },
    },
  },
} satisfies Prisma.ChequeSelect;

export type ChequeRow = Prisma.ChequeGetPayload<{ select: typeof listSelect }>;

/** A cancelled receipt keeps its cheque, which then no longer counts anywhere. */
const LIVE = { payment: { status: { not: "CANCELLED" } } } satisfies Prisma.ChequeWhereInput;

function shown(show: ChequeListShow, today: Date): Prisma.ChequeWhereInput {
  switch (show) {
    case "week":
      return { ...LIVE, status: "RECEIVED", chequeDate: { lte: addDays(today, WEEK) } };
    case "hand":
      return { ...LIVE, status: "RECEIVED" };
    case "bank":
      return { ...LIVE, status: "DEPOSITED" };
    case "bounced":
      return { ...LIVE, status: "BOUNCED" };
    case "cleared":
      return { ...LIVE, status: "CLEARED" };
    case "all":
      return {};
  }
}

/** What has to be done first stands first; what is done, the latest first. The id only settles a tie. */
function sequence(show: ChequeListShow): Prisma.ChequeOrderByWithRelationInput[] {
  const tie = [{ createdAt: "asc" }, { id: "asc" }] as const;
  switch (show) {
    case "week":
    case "hand":
      return [{ chequeDate: "asc" }, ...tie];
    case "bank":
      return [{ depositedOn: "asc" }, ...tie];
    case "bounced":
      return [{ bouncedOn: "desc" }, ...tie];
    case "cleared":
      return [{ clearedOn: "desc" }, ...tie];
    case "all":
      return [{ chequeDate: "desc" }, ...tie];
  }
}

/** `sum` adds up the whole list, not only this page; without cancelled ones. */
export async function listCheques(
  db: ScopedDb,
  { q, show }: { q: string; show: ChequeListShow },
  today: Date,
  page: number,
): Promise<{ rows: ChequeRow[]; total: number; sum: Dec }> {
  const digits = q ? phoneDigits(q) : null;
  const where: Prisma.ChequeWhereInput = {
    AND: [
      shown(show, today),
      q
        ? {
            OR: [
              { chequeNumber: { contains: q.replace(/\s/g, "") || q } },
              { bankName: { contains: q } },
              { customer: { name: { contains: q } } },
              { customer: { contactPerson: { contains: q } } },
              { payment: { number: { contains: q } } },
              ...(digits ? [{ customer: { phone: { contains: digits } } }, { customer: { whatsappPhone: { contains: digits } } }] : []),
            ],
          }
        : {},
    ],
  };
  const [rows, total, sum] = await Promise.all([
    db.cheque.findMany({ where, select: listSelect, orderBy: sequence(show), skip: (page - 1) * CHEQUE_PAGE_SIZE, take: CHEQUE_PAGE_SIZE }),
    db.cheque.count({ where }),
    db.cheque.aggregate({ where: { AND: [where, LIVE] }, _sum: { amount: true } }),
  ]);
  return { rows, total, sum: toDec(sum._sum.amount) };
}

/** For Home: how many the chip "Due this week" shows, and the first of them. */
export async function dueThisWeek(db: ScopedDb, today: Date, take: number): Promise<{ count: number; rows: ChequeRow[] }> {
  const where = shown("week", today);
  const [count, rows] = await Promise.all([
    db.cheque.count({ where }),
    db.cheque.findMany({ where, select: listSelect, orderBy: sequence("week"), take }),
  ]);
  return { count, rows };
}

/** The number on the menu: cheques that can go to the bank today (default 19). */
export async function toDepositCount(db: ScopedDb, today: Date): Promise<number> {
  return db.cheque.count({ where: { ...LIVE, status: "RECEIVED", chequeDate: { lte: today, gte: oldestValid(today) } } });
}

/** Money on cheques that the bank hasn't paid yet. */
export async function notCleared(db: ScopedDb): Promise<{ inHand: Dec; atBank: Dec }> {
  const rows = await db.cheque.groupBy({
    by: ["status"],
    where: { ...LIVE, status: { in: ["RECEIVED", "DEPOSITED"] } },
    _sum: { amount: true },
  });
  const of = (status: "RECEIVED" | "DEPOSITED") => toDec(rows.find((row) => row.status === status)?._sum.amount);
  return { inHand: of("RECEIVED"), atBank: of("DEPOSITED") };
}

/** What a customer gave us and the bank hasn't paid yet, by date; the buyer sees these too. */
export async function waitingCheques(db: ScopedDb, customerId: string) {
  return db.cheque.findMany({
    where: { ...LIVE, customerId, status: { in: ["RECEIVED", "DEPOSITED"] } },
    select: { id: true, chequeNumber: true, bankName: true, chequeDate: true, amount: true },
    orderBy: [{ chequeDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}
export type WaitingCheque = Awaited<ReturnType<typeof waitingCheques>>[number];

// ── For the forms. Plain text, ready for the browser. ──

/** What the form knows about the cheques of a customer. */
export type ChequeHints = {
  /** The bank of their last one. */
  bank: string;
  /** The last one that bounced, also if it cleared later. */
  bounced: { number: string; amount: string; date: string } | null;
};

export async function chequeHints(db: ScopedDb, customerId: string): Promise<ChequeHints> {
  const [latest, bounced] = await Promise.all([
    db.cheque.findFirst({ where: { ...LIVE, customerId }, select: { bankName: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
    db.cheque.findFirst({
      where: { ...LIVE, customerId, bouncedOn: { not: null } },
      select: { chequeNumber: true, amount: true, bouncedOn: true },
      orderBy: [{ bouncedOn: "desc" }, { id: "desc" }],
    }),
  ]);
  return {
    bank: latest?.bankName ?? "",
    bounced: bounced && { number: bounced.chequeNumber, amount: bounced.amount.toFixed(2), date: formatDate(bounced.bouncedOn!) },
  };
}

/** Banks typed before, offered while typing. */
export async function knownBanks(db: ScopedDb): Promise<string[]> {
  const rows = await db.cheque.findMany({ distinct: ["bankName"], select: { bankName: true }, orderBy: { bankName: "asc" }, take: 100 });
  return rows.map(({ bankName }) => bankName);
}

/** For the advance on an order, where the customer is known from the start. */
export async function forAdvance(db: ScopedDb, customerId: string, today: Date) {
  const [hints, banks] = await Promise.all([chequeHints(db, customerId), knownBanks(db)]);
  return { hints, banks, lastDate: toISODate(addDays(today, MAX_DAYS_AHEAD)) };
}
