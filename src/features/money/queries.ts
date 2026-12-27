import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { daysBetween, toISODate } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb } from "@/server/tenant";
import { IT_COUNTS } from "../payments/advance";
import { AGES, ageStarts, type Age } from "./ageing";
import type { MoneyView } from "./list-url";

// Who owes how much, and since when (plans/09-payments.md, defaults 12 and 13).

export const MONEY_PAGE_SIZE = 20;
/** The chip "Reminded": in the last so many days. */
const REMINDED_DAYS = 30;

const ZERO = new D(0);

export type Debtor = {
  id: string;
  name: string;
  city: string | null;
  contactPerson: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  deleted: boolean;
  bills: number;
  total: Dec;
  overdue: Dec;
  /** Of the bill that is overdue longest; 0 = nothing overdue. */
  daysOverdue: number;
  /** The first due date of all open bills. */
  dueDate: Date;
  ages: Record<Age, Dec>;
};

export type MoneyTotals = { customers: number; total: Dec; overdue: Dec; late: number; ages: Record<Age, Dec> };

type Sums = {
  id: string;
  name: string;
  city: string | null;
  contactPerson: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  deletedAt: Date | null;
  bills: bigint;
  total: MoneyValue;
  overdue: MoneyValue;
  dueDate: Date;
} & Record<`age_${Age}`, MoneyValue>;

/** Everyone with an open bill, the longest overdue first. Added up by the database. */
async function debtors(db: ScopedDb, companyId: string, today: Date): Promise<Debtor[]> {
  const day = toISODate(today);
  const [to30, to60, to90] = ageStarts(today).map(toISODate);
  // Raw SQL isn't scoped by tenant.ts: the company stands here by hand.
  const rows = await db.$queryRaw<Sums[]>`
    SELECT c.id, c.name, c.city, c.contactPerson, c.phone, c.whatsappPhone, c.deletedAt,
      COUNT(*) AS bills,
      SUM(i.balanceDue) AS total,
      SUM(CASE WHEN i.dueDate < ${day} THEN i.balanceDue ELSE 0 END) AS overdue,
      MIN(i.dueDate) AS dueDate,
      SUM(CASE WHEN i.invoiceDate >= ${to30} THEN i.balanceDue ELSE 0 END) AS age_30,
      SUM(CASE WHEN i.invoiceDate < ${to30} AND i.invoiceDate >= ${to60} THEN i.balanceDue ELSE 0 END) AS age_60,
      SUM(CASE WHEN i.invoiceDate < ${to60} AND i.invoiceDate >= ${to90} THEN i.balanceDue ELSE 0 END) AS age_90,
      SUM(CASE WHEN i.invoiceDate < ${to90} THEN i.balanceDue ELSE 0 END) AS age_old
    FROM Invoice i
    JOIN Customer c ON c.id = i.customerId AND c.companyId = i.companyId
    WHERE i.companyId = ${companyId} AND i.status = 'ISSUED' AND i.balanceDue > 0
    GROUP BY c.id, c.name, c.city, c.contactPerson, c.phone, c.whatsappPhone, c.deletedAt`;
  return rows
    .map(({ deletedAt, bills, total, overdue, dueDate, age_30, age_60, age_90, age_old, ...customer }) => ({
      ...customer,
      deleted: deletedAt !== null,
      bills: Number(bills),
      total: toDec(total),
      overdue: toDec(overdue),
      daysOverdue: Math.max(0, daysBetween(dueDate, today)),
      dueDate,
      ages: { "30": toDec(age_30), "60": toDec(age_60), "90": toDec(age_90), old: toDec(age_old) },
    }))
    .toSorted(
      (a, b) => a.dueDate.getTime() - b.dueDate.getTime() || b.total.comparedTo(a.total) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1),
    );
}

export type DebtorRow = Debtor & {
  lastPayment: { date: Date; amount: Dec } | null;
  remindedAt: Date | null;
  /** Money we hold that is on no bill. */
  advance: Dec;
};

const sum = (rows: Debtor[], of: (row: Debtor) => Dec) => rows.reduce((total, row) => total.plus(of(row)), ZERO);

const totalsOf = (all: Debtor[]): MoneyTotals => ({
  customers: all.length,
  total: sum(all, (row) => row.total),
  overdue: sum(all, (row) => row.overdue),
  late: all.filter((row) => !row.overdue.isZero()).length,
  ages: Object.fromEntries(AGES.map((age) => [age, sum(all, (row) => row.ages[age])])) as Record<Age, Dec>,
});

/** For Home and the daily summary: the sums of the Money screen, and who owes the most that is overdue (plans/11-dashboard.md, Q1). */
export async function moneyAtAGlance(
  db: ScopedDb,
  companyId: string,
  today: Date,
  take = 0,
): Promise<{ totals: MoneyTotals; overdue: Debtor[] }> {
  const all = await debtors(db, companyId, today); // the longest overdue first: that settles a tie
  const overdue = all.filter((row) => !row.overdue.isZero()).toSorted((a, b) => b.overdue.comparedTo(a.overdue));
  return { totals: totalsOf(all), overdue: overdue.slice(0, take) };
}

/** `totals` are of everybody, whatever the list is filtered by. */
export async function moneyToReceive(
  db: ScopedDb,
  companyId: string,
  view: MoneyView,
  today: Date,
): Promise<{ rows: DebtorRow[]; found: number; foundTotal: Dec; totals: MoneyTotals; page: number; pages: number }> {
  const all = await debtors(db, companyId, today);
  const totals = totalsOf(all);

  const recently = view.show === "reminded" ? await remindedSince(db, daysAgo(REMINDED_DAYS)) : null;
  const text = view.q.toLocaleLowerCase();
  const digits = phoneDigits(view.q);
  const found = all.filter(
    (row) =>
      (view.show !== "overdue" || !row.overdue.isZero()) &&
      (recently === null || recently.has(row.id)) &&
      (view.age === null || !row.ages[view.age].isZero()) &&
      (text === "" ||
        [row.name, row.city, row.contactPerson].some((value) => value?.toLocaleLowerCase().includes(text)) ||
        (digits !== null && [row.phone, row.whatsappPhone].some((value) => value?.includes(digits)))),
  );
  const pages = Math.max(1, Math.ceil(found.length / MONEY_PAGE_SIZE));
  const page = Math.min(view.page, pages);
  const shown = found.slice((page - 1) * MONEY_PAGE_SIZE, page * MONEY_PAGE_SIZE);
  const ids = shown.map((row) => row.id);
  const [payments, reminded, held] = await Promise.all([lastPayments(db, ids), lastReminders(db, ids), advances(db, ids)]);
  return {
    rows: shown.map((row) => ({
      ...row,
      lastPayment: payments.get(row.id) ?? null,
      remindedAt: reminded.get(row.id) ?? null,
      advance: held.get(row.id) ?? ZERO,
    })),
    found: found.length,
    foundTotal: sum(found, (row) => row.total),
    totals,
    page,
    pages,
  };
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

const REMINDERS = { entityType: "customer", action: "reminder" } satisfies Prisma.ActivityLogWhereInput;

async function remindedSince(db: ScopedDb, since: Date): Promise<Set<string>> {
  const rows = await db.activityLog.groupBy({ by: ["entityId"], where: { ...REMINDERS, createdAt: { gte: since } } });
  return new Set(rows.map((row) => row.entityId));
}

/** When each customer was reminded last. */
export async function lastReminders(db: ScopedDb, customerIds: string[]): Promise<Map<string, Date>> {
  if (customerIds.length === 0) return new Map();
  const rows = await db.activityLog.groupBy({
    by: ["entityId"],
    where: { ...REMINDERS, entityId: { in: customerIds } },
    _max: { createdAt: true },
  });
  return new Map(rows.flatMap(({ entityId, _max }) => (_max.createdAt ? [[entityId, _max.createdAt] as const] : [])));
}

/** Cheques only once they have cleared: the others stand beside it. */
const RECEIVED = { status: "CLEARED" } satisfies Prisma.PaymentWhereInput;

/** The last day each customer paid something, and how much on that day. */
export async function lastPayments(db: ScopedDb, customerIds: string[]): Promise<Map<string, { date: Date; amount: Dec }>> {
  if (customerIds.length === 0) return new Map();
  const newest = await db.payment.groupBy({
    by: ["customerId"],
    where: { ...RECEIVED, customerId: { in: customerIds } },
    _max: { paymentDate: true },
  });
  const days = newest.flatMap(({ customerId, _max }) => (_max.paymentDate ? [{ customerId, paymentDate: _max.paymentDate }] : []));
  if (days.length === 0) return new Map();
  const sums = await db.payment.groupBy({
    by: ["customerId", "paymentDate"],
    where: { ...RECEIVED, OR: days },
    _sum: { amount: true },
  });
  return new Map(sums.map(({ customerId, paymentDate, _sum }) => [customerId, { date: paymentDate, amount: toDec(_sum.amount) }]));
}

/** Received money that is on no bill, by customer. */
async function advances(db: ScopedDb, customerIds: string[]): Promise<Map<string, Dec>> {
  if (customerIds.length === 0) return new Map();
  const rows = await db.payment.groupBy({
    by: ["customerId"],
    where: { customerId: { in: customerIds }, ...IT_COUNTS, unallocated: { gt: 0 } },
    _sum: { unallocated: true },
  });
  return new Map(rows.map(({ customerId, _sum }) => [customerId, toDec(_sum.unallocated)]));
}

export type Dues = { total: Dec; overdue: Dec; daysOverdue: number };

/** What some customers owe, for a list of them (default 25) and the line in a form (default 26). */
export async function duesOf(db: ScopedDb, customerIds: string[], today: Date): Promise<Map<string, Dues>> {
  if (customerIds.length === 0) return new Map();
  const open = { customerId: { in: customerIds }, status: "ISSUED", balanceDue: { gt: 0 } } satisfies Prisma.InvoiceWhereInput;
  const [all, late] = await Promise.all([
    db.invoice.groupBy({ by: ["customerId"], where: open, _sum: { balanceDue: true } }),
    db.invoice.groupBy({
      by: ["customerId"],
      where: { ...open, dueDate: { lt: today } },
      _sum: { balanceDue: true },
      _min: { dueDate: true },
    }),
  ]);
  const overdue = new Map(late.map((row) => [row.customerId, row]));
  return new Map(
    all.map(({ customerId, _sum }) => {
      const own = overdue.get(customerId);
      const since = own?._min.dueDate;
      return [
        customerId,
        { total: toDec(_sum.balanceDue), overdue: toDec(own?._sum.balanceDue), daysOverdue: since ? daysBetween(since, today) : 0 },
      ];
    }),
  );
}
