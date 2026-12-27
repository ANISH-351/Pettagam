import type { DemoLine } from "./quotations";

// 12 made-up invoices and 3 old bills. Among them two parts of one order, one to Bengaluru (IGST), one with
// two GST rates, one paid by its advance, two part paid, some overdue, and one cancelled and made again. The
// invoice dates go up with the numbers. The days count from the day the demo data is loaded.

type Person = "demo-user-owner" | "demo-user-accounts";

export type DemoInvoice = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  by: Person;
  /** Invoice date. */
  daysAgo: number;
  /** The lines, or what is billed of an order in data/orders.ts (the first one is 1): quantity by item, or all of it. */
  from: { lines: DemoLine[] } | { order: number; qty: Record<string, string> | "all" };
  poNumber?: string;
  shipTo?: string;
  notes?: string;
  /** How the buyer got it. Without it the invoice can still be changed. */
  given?: { how: "whatsapp" | "print"; daysAgo: number };
  /** How often the buyer opened the link, and when last. */
  opened?: { times: number; daysAgo: number };
  cancelled?: { daysAgo: number; reason: string };
};

export const DEMO_INVOICES: DemoInvoice[] = [
  {
    customer: "Bhavani Textiles",
    by: "demo-user-accounts",
    daysAgo: 54,
    from: { lines: [{ item: "Single jersey fabric 180 GSM", qty: "180.25" }, { item: "Rib fabric 1x1", qty: "24" }] },
    given: { how: "print", daysAgo: 54 },
  },
  {
    customer: "Cauvery Kids Wear",
    by: "demo-user-accounts",
    daysAgo: 47,
    from: { lines: [{ item: "Kids T-shirt, printed", qty: "350", percentOff: "2" }, { item: "Baby romper", qty: "100" }] },
    given: { how: "whatsapp", daysAgo: 47 },
    opened: { times: 4, daysAgo: 20 },
  },
  {
    customer: "Dheeran Exports",
    by: "demo-user-owner",
    daysAgo: 40,
    from: { lines: [{ item: "Hoodie, fleece 300 GSM", qty: "120" }, { item: "Winter jacket, premium", qty: "30" }] },
    poNumber: "DE/26/77",
    given: { how: "whatsapp", daysAgo: 40 },
    opened: { times: 2, daysAgo: 38 },
  },
  {
    customer: "Garden City Apparels",
    by: "demo-user-accounts",
    daysAgo: 35,
    from: { lines: [{ item: "Sweatshirt, round neck", qty: "150", rate: "465" }] },
    poNumber: "GCA-1142",
    shipTo: "Garden City Apparels, Godown 3\n14, Mysore Road, Nayandahalli\nBengaluru 560039",
    notes: "Sent by lorry, 6 cartons.",
    given: { how: "whatsapp", daysAgo: 35 },
    opened: { times: 1, daysAgo: 35 },
  },
  {
    customer: "Marina T-Shirts",
    by: "demo-user-accounts",
    daysAgo: 19,
    from: { lines: [{ item: "Round neck T-shirt 160 GSM", qty: "400", rate: "165" }] },
    given: { how: "whatsapp", daysAgo: 19 },
    opened: { times: 1, daysAgo: 19 },
    cancelled: { daysAgo: 18, reason: "Wrong amount or item" },
  },
  {
    customer: "Marina T-Shirts",
    by: "demo-user-owner",
    daysAgo: 18,
    from: { lines: [{ item: "Round neck T-shirt 160 GSM", qty: "400", rate: "156" }] },
    given: { how: "whatsapp", daysAgo: 18 },
    opened: { times: 3, daysAgo: 6 },
  },
  {
    customer: "Pothigai Hosiery",
    by: "demo-user-accounts",
    daysAgo: 16,
    from: { order: 1, qty: "all" },
    given: { how: "print", daysAgo: 16 },
  },
  {
    customer: "Annai Garments",
    by: "demo-user-accounts",
    daysAgo: 10,
    from: { order: 4, qty: { "Round neck T-shirt 180 GSM": "500" } },
    given: { how: "whatsapp", daysAgo: 10 },
    opened: { times: 2, daysAgo: 9 },
  },
  {
    customer: "Bhavani Textiles",
    by: "demo-user-accounts",
    daysAgo: 3,
    from: { order: 2, qty: "all" },
    given: { how: "print", daysAgo: 3 },
  },
  {
    customer: "Annai Garments",
    by: "demo-user-accounts",
    daysAgo: 2,
    from: { order: 4, qty: { "Round neck T-shirt 180 GSM": "300" } },
    given: { how: "whatsapp", daysAgo: 2 },
  },
  {
    customer: "Chennai Fashion Hub",
    by: "demo-user-owner",
    daysAgo: 1,
    from: { order: 6, qty: { "Hoodie, fleece 300 GSM": "60" } },
    given: { how: "whatsapp", daysAgo: 1 },
    opened: { times: 1, daysAgo: 1 },
  },
  {
    customer: "Sakthi Sports Wear",
    by: "demo-user-accounts",
    daysAgo: 0,
    from: { order: 5, qty: "all" },
  },
];

/** Bills from before the app; `number` empty = the app gives one. */
export type DemoOldBill = { customer: string; number?: string; amount: string; daysAgo: number; enteredDaysAgo: number };

export const DEMO_OLD_BILLS: DemoOldBill[] = [
  { customer: "Dheeran Exports", number: "318", amount: "86400.00", daysAgo: 165, enteredDaysAgo: 42 },
  { customer: "Kongu School Uniforms", number: "341", amount: "52750.00", daysAgo: 110, enteredDaysAgo: 28 },
  { customer: "Velan Stores", amount: "18300.00", daysAgo: 80, enteredDaysAgo: 9 },
];
