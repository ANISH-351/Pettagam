import type { LostReason } from "../../../src/generated/prisma/enums";

// 12 made-up quotations: 2 drafts, 4 waiting for an answer (one of them version 2), 2 expired, 2 won
// and 2 lost. Two go to Bengaluru, so they have IGST; one has 18% GST. Oldest first, as they are
// numbered. The days count from the day the demo data is loaded.

type Person = "demo-user-owner" | "demo-user-sales";

/** Rate, GST, HSN and description come from the item (data/items.ts) where they aren't given. */
export type DemoLine = { item: string; qty: string; rate?: string; percentOff?: string; description?: string };

export type DemoQuotation = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  /** Name of a demo enquiry (data/enquiries.ts) it was made from. */
  enquiry?: string;
  by: Person;
  /** Oldest first. A version without `sentDaysAgo` is still a draft. */
  versions: { madeDaysAgo: number; sentDaysAgo?: number; lines: DemoLine[]; notes?: string }[];
  language?: "EN" | "TA";
  /** How often the buyer opened the link, and when last. */
  opened?: { times: number; daysAgo: number };
  /** What came of the app's follow-ups, one text for each that is done. */
  answers?: string[];
  won?: { daysAgo: number };
  lost?: { daysAgo: number; reason: LostReason; note?: string };
};

export const DEMO_QUOTATIONS: DemoQuotation[] = [
  {
    customer: "Dheeran Exports",
    by: "demo-user-owner",
    versions: [{ madeDaysAgo: 28, sentDaysAgo: 28, lines: [{ item: "Single jersey fabric 180 GSM", qty: "500" }, { item: "Rib fabric 1x1", qty: "40.5" }] }],
    opened: { times: 2, daysAgo: 27 },
    answers: ["Comparing with two other mills", "Will decide after the buyer's visit"],
  },
  {
    customer: "Sakthi Sports Wear",
    enquiry: "Sakthi Sports Wear",
    by: "demo-user-sales",
    versions: [
      {
        madeDaysAgo: 19,
        sentDaysAgo: 19,
        lines: [
          { item: "Round neck T-shirt 160 GSM", qty: "210", rate: "240", description: "Dry-fit jersey with name and number, 15 teams of 14" },
          { item: "Sample design and pattern", qty: "1" },
        ],
      },
    ],
    opened: { times: 4, daysAgo: 16 },
    answers: ["Likes the sample, asking the teams"],
    won: { daysAgo: 15 },
  },
  {
    customer: "Lakshmi Silks and Readymades",
    by: "demo-user-sales",
    versions: [
      {
        madeDaysAgo: 18,
        sentDaysAgo: 18,
        lines: [{ item: "Ladies leggings, ankle length", qty: "300", percentOff: "3" }, { item: "Ladies leggings, full length", qty: "200", percentOff: "3" }],
      },
    ],
    language: "TA",
    answers: ["Owner is out of town", "Asked us to call again next month"],
  },
  {
    customer: "Garden City Apparels",
    by: "demo-user-sales",
    versions: [{ madeDaysAgo: 16, sentDaysAgo: 16, lines: [{ item: "Winter jacket, premium", qty: "60", percentOff: "5" }] }],
    opened: { times: 1, daysAgo: 16 },
    answers: ["Says the price is high"],
    lost: { daysAgo: 10, reason: "PRICE_HIGH", note: "Wanted ₹2,400 a piece." },
  },
  {
    customer: "Chennai Fashion Hub",
    by: "demo-user-owner",
    versions: [
      {
        madeDaysAgo: 12,
        sentDaysAgo: 12,
        lines: [{ item: "Hoodie, fleece 300 GSM", qty: "150", rate: "610" }, { item: "Sweatshirt, round neck", qty: "100" }],
        notes: "Packing: 1 piece in a polybag, 25 pieces in a carton.",
      },
    ],
    opened: { times: 3, daysAgo: 9 },
    answers: ["Yes, wants delivery within three weeks"],
    won: { daysAgo: 9 },
  },
  {
    customer: "Cauvery Kids Wear",
    by: "demo-user-sales",
    versions: [{ madeDaysAgo: 9, sentDaysAgo: 9, lines: [{ item: "Kids T-shirt, printed", qty: "400" }, { item: "Baby romper", qty: "150" }] }],
    answers: ["Needs the goods within a week"],
    lost: { daysAgo: 5, reason: "DELIVERY_TIME" },
  },
  {
    customer: "Noyyal Knit Exports",
    by: "demo-user-owner",
    versions: [
      { madeDaysAgo: 8, sentDaysAgo: 8, lines: [{ item: "Polo T-shirt 220 GSM", qty: "1000", rate: "280" }] },
      {
        madeDaysAgo: 3,
        sentDaysAgo: 3,
        lines: [{ item: "Polo T-shirt 220 GSM", qty: "1500", rate: "272", percentOff: "2" }],
        notes: "New rate for 1,500 pieces, as discussed on the phone.",
      },
    ],
    opened: { times: 5, daysAgo: 1 },
  },
  {
    customer: "Kongu School Uniforms",
    enquiry: "Kongu School Uniforms",
    by: "demo-user-owner",
    versions: [
      {
        madeDaysAgo: 5,
        sentDaysAgo: 5,
        lines: [{ item: "Round neck T-shirt 180 GSM", qty: "800", rate: "178", description: "House T-shirts for the sports day, 200 each in red, blue, green and yellow" }],
      },
    ],
    language: "TA",
    opened: { times: 2, daysAgo: 4 },
    answers: ["The headmaster is checking the sizes"],
  },
  {
    customer: "Namma Bengaluru Traders",
    by: "demo-user-owner",
    versions: [{ madeDaysAgo: 2, sentDaysAgo: 2, lines: [{ item: "Men's vest, white", qty: "50" }, { item: "Men's brief", qty: "50" }, { item: "Ladies panties", qty: "40" }] }],
  },
  {
    customer: "Marina T-Shirts",
    by: "demo-user-sales",
    versions: [{ madeDaysAgo: 1, sentDaysAgo: 0, lines: [{ item: "Round neck T-shirt 180 GSM", qty: "600", rate: "182" }] }],
    opened: { times: 1, daysAgo: 0 },
  },
  {
    customer: "Iniya Boutique",
    by: "demo-user-sales",
    versions: [{ madeDaysAgo: 1, lines: [{ item: "Ladies leggings, ankle length", qty: "50" }, { item: "Kids T-shirt, printed", qty: "60" }] }],
  },
  {
    customer: "Annai Garments",
    enquiry: "Annai Garments",
    by: "demo-user-sales",
    versions: [{ madeDaysAgo: 0, lines: [{ item: "Round neck T-shirt 180 GSM", qty: "1200", rate: "176", description: "Same shades as last time" }] }],
  },
];
