import type { Role } from "@/generated/prisma/enums";
import { can, type Permission } from "@/lib/permissions";

// Who sees what on Home (plans/11-dashboard.md, the table in §2). What a role doesn't have here isn't even
// asked for in the database (queries.ts).

/** What each card needs, by its key: the money ones stand first, in larger letters. */
export const MONEY_CARDS = { receive: "payments.view", overdue: "payments.view", received: "payments.view" } as const satisfies Record<string, Permission>;
export const COUNT_CARDS = {
  orders: "orders.view",
  lateOrders: "orders.view",
  weekOrders: "orders.view",
  followUps: "followUps.view",
  quotes: "quotations.view",
  enquiries: "enquiries.manage",
  cheques: "cheques.manage",
} as const satisfies Record<string, Permission>;
export const LISTS = {
  overdue: "payments.view",
  followUps: "followUps.view",
  orders: "orders.view",
  cheques: "cheques.manage",
} as const satisfies Record<string, Permission>;

export type MoneyCard = keyof typeof MONEY_CARDS;
export type CountCard = keyof typeof COUNT_CARDS;
export type HomeList = keyof typeof LISTS;

export type Home = {
  money: readonly MoneyCard[];
  counts: readonly CountCard[];
  lists: readonly HomeList[];
  /** The chart, the way to Today's summary, and the first steps of a new company. */
  owner: boolean;
};

const HOME: Record<Role, Home> = {
  OWNER: { money: ["receive", "overdue", "received"], counts: ["orders", "followUps", "quotes"], lists: ["overdue", "followUps", "orders"], owner: true },
  SALES: { money: [], counts: ["followUps", "quotes", "enquiries"], lists: ["followUps", "orders"], owner: false },
  ACCOUNTS: { money: ["receive", "overdue", "received"], counts: ["cheques", "followUps"], lists: ["overdue", "cheques", "followUps"], owner: false },
  SUPERVISOR: { money: [], counts: ["orders", "lateOrders", "weekOrders"], lists: ["orders"], owner: false },
};

/** Should a permission change one day, its card goes with it. */
export function homeFor(role: Role): Home {
  const home = HOME[role];
  return {
    money: home.money.filter((key) => can(role, MONEY_CARDS[key])),
    counts: home.counts.filter((key) => can(role, COUNT_CARDS[key])),
    lists: home.lists.filter((key) => can(role, LISTS[key])),
    owner: home.owner && can(role, "summary.view"),
  };
}
