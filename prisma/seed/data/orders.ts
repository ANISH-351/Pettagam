import type { DemoLine } from "./quotations";

// 8 made-up orders: one late, two due this week, one later, one dispatched, one completed, one cancelled,
// and one the Supervisor wrote, with rates to check. Two come from the won quotations, one goes to
// Bengaluru (IGST), three have an advance. Oldest first, as they are numbered. The days count from the
// day the demo data is loaded.

type Person = "demo-user-owner" | "demo-user-sales" | "demo-user-accounts" | "demo-user-supervisor";
type Step = "IN_PROGRESS" | "READY" | "DISPATCHED" | "COMPLETED";

export type DemoOrder = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  by: Person;
  daysAgo: number;
  /** Days from today to the delivery date; negative = in the past. */
  deliverIn: number;
  /** The lines, or the number of a won quotation in data/quotations.ts (the second one is 2). */
  from: { lines: DemoLine[] } | { quotation: number };
  poNumber?: string;
  notes?: string;
  moves?: { to: Step; daysAgo: number; by: Person }[];
  cancelled?: { daysAgo: number; reason: string };
  /** `share` of the total in percent, in whole rupees. */
  advance?: { daysAgo: number; share: number; mode: "CASH" | "UPI" | "BANK_TRANSFER"; reference?: string; by: Person };
};

export const DEMO_ORDERS: DemoOrder[] = [
  {
    customer: "Pothigai Hosiery",
    by: "demo-user-owner",
    daysAgo: 40,
    deliverIn: -14,
    from: { lines: [{ item: "Fabric knitting", qty: "850.5" }, { item: "T-shirt stitching", qty: "2400", rate: "30" }] },
    poNumber: "PH/JW/118",
    moves: [
      { to: "IN_PROGRESS", daysAgo: 37, by: "demo-user-supervisor" },
      { to: "READY", daysAgo: 18, by: "demo-user-supervisor" },
      { to: "DISPATCHED", daysAgo: 16, by: "demo-user-supervisor" },
      { to: "COMPLETED", daysAgo: 12, by: "demo-user-owner" },
    ],
  },
  {
    customer: "Bhavani Textiles",
    by: "demo-user-owner",
    daysAgo: 25,
    deliverIn: -2,
    from: { lines: [{ item: "Interlock fabric 200 GSM", qty: "320", percentOff: "2" }, { item: "Rib fabric 1x1", qty: "45.75" }] },
    moves: [
      { to: "IN_PROGRESS", daysAgo: 21, by: "demo-user-supervisor" },
      { to: "READY", daysAgo: 5, by: "demo-user-supervisor" },
      { to: "DISPATCHED", daysAgo: 3, by: "demo-user-supervisor" },
    ],
  },
  {
    customer: "Velan Stores",
    by: "demo-user-owner",
    daysAgo: 22,
    deliverIn: -6,
    from: { lines: [{ item: "Men's vest, white", qty: "20" }, { item: "Men's brief", qty: "15" }] },
    cancelled: { daysAgo: 17, reason: "Buyer cancelled. Shop is being rebuilt, will order again when it opens." },
  },
  {
    customer: "Annai Garments",
    by: "demo-user-owner",
    daysAgo: 20,
    deliverIn: -4,
    from: {
      lines: [
        { item: "Round neck T-shirt 180 GSM", qty: "1000", rate: "178", description: "Navy blue, 180 GSM\nS-200 M-350 L-300 XL-150" },
        { item: "Polo T-shirt 220 GSM", qty: "150", description: "White, logo on the left chest" },
      ],
    },
    poNumber: "AG-2291",
    notes: "Navy fabric first. The logo file is with Selvi.",
    moves: [{ to: "IN_PROGRESS", daysAgo: 16, by: "demo-user-supervisor" }],
    advance: { daysAgo: 19, share: 25, mode: "CASH", by: "demo-user-accounts" },
  },
  {
    customer: "Sakthi Sports Wear",
    by: "demo-user-sales",
    daysAgo: 15,
    deliverIn: 3,
    from: { quotation: 2 },
    notes: "Team lists come by mail. Pack 14 pieces per team.",
    moves: [
      { to: "IN_PROGRESS", daysAgo: 12, by: "demo-user-supervisor" },
      { to: "READY", daysAgo: 1, by: "demo-user-supervisor" },
    ],
    advance: { daysAgo: 14, share: 50, mode: "UPI", reference: "UPI 634112907745", by: "demo-user-owner" },
  },
  {
    customer: "Chennai Fashion Hub",
    by: "demo-user-owner",
    daysAgo: 9,
    deliverIn: 6,
    from: { quotation: 5 },
    poNumber: "CFH/26/0457",
    notes: "1 piece in a polybag, 25 pieces in a carton.",
    moves: [{ to: "IN_PROGRESS", daysAgo: 7, by: "demo-user-supervisor" }],
    advance: { daysAgo: 8, share: 50, mode: "BANK_TRANSFER", reference: "NEFT N358221904", by: "demo-user-accounts" },
  },
  {
    customer: "Garden City Apparels",
    by: "demo-user-owner",
    daysAgo: 4,
    deliverIn: 24,
    from: { lines: [{ item: "Hoodie, fleece 300 GSM", qty: "200", percentOff: "3", description: "Black and grey melange, 100 each\nM-80 L-80 XL-40" }] },
    poNumber: "GCA-1180",
  },
  {
    customer: "Cauvery Kids Wear",
    by: "demo-user-supervisor",
    daysAgo: 0,
    deliverIn: 12,
    from: {
      lines: [
        { item: "Kids T-shirt, printed", qty: "300", description: "Animal prints, 2 to 8 years" },
        { item: "Baby romper", qty: "120" },
        { item: "Export surplus T-shirts, mixed", qty: "80" },
      ],
    },
    notes: "Ordered on the phone.",
  },
];
