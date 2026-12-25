import type { EnquirySource, EnquiryStatus, LostReason } from "../../../src/generated/prisma/enums";

// 10 made-up enquiries: every status, every source. Those linked to a demo customer have that
// customer's mobile; the others get DEMO_WHATSAPP_NUMBER, or a made-up number when it isn't set.

type Person = "demo-user-owner" | "demo-user-sales";

export type DemoEnquiry = {
  name: string;
  /** Name of a demo customer (data/customers.ts). */
  customer?: string;
  noPhone?: true;
  requirement?: string;
  source: EnquirySource;
  by: Person;
  daysAgo: number;
  /** What happened after it was noted, oldest first. */
  then?: { status: EnquiryStatus; daysAgo: number; lostReason?: LostReason; lostNote?: string }[];
};

export const DEMO_ENQUIRIES: DemoEnquiry[] = [
  {
    name: "Karthik, Salem",
    requirement: "500 polo T-shirts with a chest logo, 3 colours. Wants a sample before Pongal.",
    source: "WHATSAPP",
    by: "demo-user-sales",
    daysAgo: 0,
  },
  {
    name: "Annai Garments",
    customer: "Annai Garments",
    requirement: "Repeat order: 1,200 round-neck T-shirts, same shades as last time",
    source: "PHONE",
    by: "demo-user-sales",
    daysAgo: 1,
  },
  {
    name: "Meena Tex",
    requirement: "Kids leggings, sizes 2 to 10 years, about 2,000 pieces. Asked for the rate per dozen.",
    source: "INDIAMART",
    by: "demo-user-sales",
    daysAgo: 4,
  },
  {
    name: "Walk-in, school uniforms",
    noPhone: true,
    requirement: "Track pants for a school in Avinashi. Will come back with the size list.",
    source: "WALK_IN",
    by: "demo-user-owner",
    daysAgo: 3,
  },
  {
    name: "Kongu School Uniforms",
    customer: "Kongu School Uniforms",
    requirement: "800 house T-shirts in 4 colours for the sports day",
    source: "REFERENCE",
    by: "demo-user-owner",
    daysAgo: 6,
    then: [{ status: "QUOTED", daysAgo: 5 }],
  },
  {
    name: "Rainbow Boutique",
    requirement: "Printed leggings, 300 pieces, mixed sizes",
    source: "INDIAMART",
    by: "demo-user-sales",
    daysAgo: 8,
    then: [{ status: "QUOTED", daysAgo: 7 }],
  },
  {
    name: "Sakthi Sports Wear",
    customer: "Sakthi Sports Wear",
    requirement: "Dry-fit jerseys with numbers, 15 teams of 14",
    source: "WHATSAPP",
    by: "demo-user-sales",
    daysAgo: 20,
    then: [
      { status: "QUOTED", daysAgo: 19 },
      { status: "WON", daysAgo: 15 },
    ],
  },
  {
    name: "Velan Stores",
    customer: "Velan Stores",
    requirement: "200 cotton vests for the shop",
    source: "PHONE",
    by: "demo-user-owner",
    daysAgo: 25,
    then: [{ status: "WON", daysAgo: 25 }],
  },
  {
    name: "Madurai Readymades",
    requirement: "1,000 hoodies, 320 GSM, delivery in 10 days",
    source: "INDIAMART",
    by: "demo-user-sales",
    daysAgo: 18,
    then: [
      { status: "QUOTED", daysAgo: 17 },
      { status: "LOST", daysAgo: 12, lostReason: "PRICE_HIGH", lostNote: "Got it ₹22 cheaper per piece in Ludhiana." },
    ],
  },
  {
    name: "Event organiser, Coimbatore",
    requirement: "150 T-shirts with a sponsor print, within 3 days",
    source: "OTHER",
    by: "demo-user-sales",
    daysAgo: 30,
    then: [{ status: "LOST", daysAgo: 29, lostReason: "DELIVERY_TIME" }],
  },
];
