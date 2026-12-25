// 8 made-up payments and 2 reminders. Among the payments one of each kind: a bill paid in full, part of a bill by
// cash and by UPI, two bills at once, with TDS, short by a small discount, too much, and one cancelled. What is
// still open afterwards is of every age, with five customers overdue. In the order of their receipt numbers,
// which go on after the advances in orders.ts. The days count from the day the demo data is loaded.

type Person = "demo-user-owner" | "demo-user-accounts";

export type DemoPayment = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  by: Person;
  daysAgo: number;
  mode: "CASH" | "UPI" | "BANK_TRANSFER";
  reference?: string;
  /** Left out: what the bills have open, less TDS and discount. */
  amount?: string;
  /** Percent of the value before GST. */
  tdsPercent?: number;
  discount?: string;
  note?: string;
  /** Numbers in data/invoices.ts: 1 = the first invoice, "old 1" = the first old bill. The first is paid first. */
  bills: (number | `old ${number}`)[];
  cancelled?: { reason: string };
};

export const DEMO_PAYMENTS: DemoPayment[] = [
  {
    customer: "Dheeran Exports",
    by: "demo-user-accounts",
    daysAgo: 7,
    mode: "BANK_TRANSFER",
    reference: "RTGS R358771204",
    note: "For the October invoice. The old bill comes next month, they say.",
    bills: [3],
  },
  {
    customer: "Cauvery Kids Wear",
    by: "demo-user-accounts",
    daysAgo: 6,
    mode: "UPI",
    reference: "UPI 635207718842",
    amount: "25000.00",
    bills: [2],
  },
  {
    customer: "Marina T-Shirts",
    by: "demo-user-accounts",
    daysAgo: 5,
    mode: "UPI",
    reference: "UPI 635311904467",
    discount: "520.00",
    note: "4 pieces had a stain, agreed with Rajesh.",
    bills: [6],
  },
  {
    customer: "Garden City Apparels",
    by: "demo-user-owner",
    daysAgo: 4,
    mode: "BANK_TRANSFER",
    reference: "NEFT N358640117",
    amount: "75000.00",
    bills: [4],
  },
  {
    customer: "Velan Stores",
    by: "demo-user-accounts",
    daysAgo: 3,
    mode: "UPI",
    amount: "18300.00",
    bills: ["old 3"],
    cancelled: { reason: "Entered by mistake" },
  },
  {
    customer: "Pothigai Hosiery",
    by: "demo-user-accounts",
    daysAgo: 2,
    mode: "BANK_TRANSFER",
    reference: "NEFT N359102286",
    tdsPercent: 2,
    bills: [7],
  },
  {
    customer: "Annai Garments",
    by: "demo-user-owner",
    daysAgo: 1,
    mode: "BANK_TRANSFER",
    reference: "NEFT N359214530",
    bills: [8, 10],
  },
  {
    customer: "Kongu School Uniforms",
    by: "demo-user-accounts",
    daysAgo: 1,
    mode: "CASH",
    amount: "20000.00",
    bills: ["old 2"],
  },
];

/** Each asked for what was overdue on that day. */
export type DemoReminder = { customer: string; by: Person; daysAgo: number; bill: DemoPayment["bills"][number]; opened?: { times: number; daysAgo: number } };

export const DEMO_REMINDERS: DemoReminder[] = [
  { customer: "Kongu School Uniforms", by: "demo-user-accounts", daysAgo: 8, bill: "old 2", opened: { times: 2, daysAgo: 7 } },
  { customer: "Bhavani Textiles", by: "demo-user-owner", daysAgo: 3, bill: 1 },
];
