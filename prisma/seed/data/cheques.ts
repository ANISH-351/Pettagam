// 4 made-up cheques, one of each kind: in hand and dated in a few days, at the bank, cleared, and bounced. Their
// receipts go on after the payments in payments.ts. The days count from the day the demo data is loaded.

type Person = "demo-user-owner" | "demo-user-accounts";

export type DemoCheque = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  by: Person;
  /** When we got it. */
  daysAgo: number;
  number: string;
  bank: string;
  /** The date on it, in days from today; below zero = in the past. */
  datedIn: number;
  /** Left out: what the bill has open. */
  amount?: string;
  note?: string;
  /** Number in data/invoices.ts: 1 = the first invoice, "old 1" = the first old bill. */
  bill: number | `old ${number}`;
  depositedDaysAgo?: number;
  clearedDaysAgo?: number;
  bounced?: { daysAgo: number; reason: string };
};

export const DEMO_CHEQUES: DemoCheque[] = [
  {
    customer: "Cauvery Kids Wear",
    by: "demo-user-accounts",
    daysAgo: 2,
    number: "118204",
    bank: "Karur Vysya Bank",
    datedIn: -2,
    amount: "10000.00",
    bill: 2,
    depositedDaysAgo: 2,
    clearedDaysAgo: 1,
  },
  {
    customer: "Velan Stores",
    by: "demo-user-accounts",
    daysAgo: 2,
    number: "004512",
    bank: "Indian Overseas Bank",
    datedIn: -3,
    bill: "old 3",
    depositedDaysAgo: 2,
    bounced: { daysAgo: 1, reason: "Not enough money" },
  },
  {
    customer: "Sakthi Sports Wear",
    by: "demo-user-accounts",
    daysAgo: 1,
    number: "662310",
    bank: "Canara Bank",
    datedIn: -1,
    bill: 12,
    depositedDaysAgo: 1,
  },
  {
    customer: "Bhavani Textiles",
    by: "demo-user-owner",
    daysAgo: 1,
    number: "730091",
    bank: "Indian Bank",
    datedIn: 5,
    amount: "100000.00",
    note: "The rest comes next month, Bhavani says.",
    bill: 9,
  },
];
