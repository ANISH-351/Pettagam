import "server-only";
import { dueThisWeek, notCleared, toDepositCount } from "@/features/cheques/queries";
import { newEnquiries } from "@/features/enquiries/queries";
import { dueFollowUps, todayAndOverdue } from "@/features/follow-ups/queries";
import { moneyAtAGlance } from "@/features/money/queries";
import { dueOrders, orderCounts } from "@/features/orders/queries";
import { receivedByDay } from "@/features/payments/queries";
import { quoteCounts } from "@/features/quotations/queries";
import { addDays, startOfDayIST } from "@/lib/dates";
import { toDec } from "@/lib/money";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb } from "@/server/tenant";
import { homeFor } from "./cards";
import { CHART_MONTHS, lastMonths, sumByMonth } from "./received";
import { setupOf, type Setup } from "./setup";
import { quotesSent, receivedOf, type DaySummary } from "./summary";

/** Lines of a list on Home. */
export const LINES = 5;

/**
 * Everything Home shows this person, asked for at the same time. What their role doesn't see is null and isn't
 * read at all. The numbers come from the modules, by the conditions of the lists they lead to.
 */
export async function homeData(ctx: AppContext, today: Date) {
  const { db, user } = ctx;
  const home = homeFor(user.role);
  const { money, counts, lists, owner } = home;
  const months = lastMonths(today, owner ? CHART_MONTHS : 1);
  const [glance, waiting, received, orders, orderRows, followUps, followUpRows, quotes, enquiries, cheques, toBank, setup] = await Promise.all([
    money.includes("receive") || money.includes("overdue") || lists.includes("overdue") ? moneyAtAGlance(db, user.companyId, today, LINES) : null,
    money.includes("receive") ? notCleared(db) : null,
    money.includes("received") ? receivedByDay(db, months[0], today) : null,
    counts.includes("orders") ? orderCounts(db, today) : null,
    lists.includes("orders") ? dueOrders(ctx, today, LINES) : null,
    counts.includes("followUps") ? todayAndOverdue(db, user, today) : null,
    lists.includes("followUps") ? dueFollowUps(db, user, today, LINES) : null,
    counts.includes("quotes") ? quoteCounts(db, today) : null,
    counts.includes("enquiries") ? newEnquiries(db) : null,
    counts.includes("cheques") ? dueThisWeek(db, today, LINES) : null,
    counts.includes("cheques") ? toDepositCount(db, today) : null,
    owner ? setupFor(db, user.companyId) : null,
  ]);
  return {
    home,
    glance,
    waiting,
    /** By month, the last one is this month. */
    received: received && sumByMonth(received, months),
    orders,
    orderRows,
    followUps,
    followUpRows,
    quotes,
    enquiries,
    cheques,
    toBank,
    setup,
  };
}
export type HomeData = Awaited<ReturnType<typeof homeData>>;

/** The first steps of a new company, until all are done or the owner has hidden them. */
async function setupFor(db: ScopedDb, companyId: string): Promise<Setup | null> {
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId }, select: { address: true, setupHiddenAt: true } });
  if (company.setupHiddenAt) return null;
  const select = { id: true } as const;
  const [item, customer, quotation] = await Promise.all([
    db.item.findFirst({ where: { deletedAt: null }, select }),
    db.customer.findFirst({ where: { deletedAt: null }, select }),
    db.quotation.findFirst({ select }),
  ]);
  return setupOf({ address: company.address, item: item !== null, customer: customer !== null, quotation: quotation !== null });
}

/** One day in numbers (default 14): `day` is a day in India, whatever the clock of the server says. */
export async function daySummary({ db, user }: Pick<AppContext, "db" | "user">, day: Date, today: Date): Promise<DaySummary> {
  const thatDay = { gte: startOfDayIST(day), lt: startOfDayIST(addDays(day, 1)) };
  const taken = { orderDate: day, status: { not: "CANCELLED" } } as const;
  const [enquiries, versions, orders, toCheck, received, waiting, { totals }] = await Promise.all([
    db.enquiry.count({ where: { deletedAt: null, createdAt: thatDay } }),
    db.quotationVersion.findMany({ where: { sentAt: thatDay }, select: { quotationId: true, revision: true, grandTotal: true } }),
    db.order.aggregate({ where: taken, _count: true, _sum: { grandTotal: true } }),
    db.order.count({ where: { ...taken, ratesToCheck: true } }),
    receivedByDay(db, day, day),
    db.payment.aggregate({ where: { status: "PENDING", paymentDate: day }, _sum: { amount: true } }),
    moneyAtAGlance(db, user.companyId, today),
  ]);
  return {
    enquiries,
    quotes: quotesSent(versions),
    orders: { count: orders._count, value: toDec(orders._sum.grandTotal), toCheck },
    ...receivedOf(received),
    chequesWaiting: toDec(waiting._sum.amount),
    pending: totals.total,
    overdue: totals.overdue,
  };
}
