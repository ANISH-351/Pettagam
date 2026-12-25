// 10 made-up follow-ups: 3 for today, 2 overdue, 3 upcoming and 2 done. The days count from the day
// the demo data is loaded, so there is always something due.

type Person = "demo-user-owner" | "demo-user-sales" | "demo-user-accounts";

export type DemoFollowUp = {
  /** Name of a demo enquiry (data/enquiries.ts) or a demo customer (data/customers.ts). */
  about: { enquiry: string } | { customer: string };
  note: string;
  by: Person;
  /** Days from today: 0 = today, -2 = two days ago. */
  dueIn: number;
  notedDaysAgo: number;
  done?: { daysAgo: number; outcome: string };
};

export const DEMO_FOLLOW_UPS: DemoFollowUp[] = [
  {
    about: { enquiry: "Karthik, Salem" },
    note: "Send photos of the sample and ask which 3 colours",
    by: "demo-user-sales",
    dueIn: 0,
    notedDaysAgo: 0,
  },
  {
    about: { enquiry: "Rainbow Boutique" },
    note: "Ask if they have decided on the leggings rate",
    by: "demo-user-sales",
    dueIn: 0,
    notedDaysAgo: 4,
  },
  {
    about: { customer: "Cauvery Kids Wear" },
    note: "Ask about payment for the last bill",
    by: "demo-user-accounts",
    dueIn: 0,
    notedDaysAgo: 3,
  },
  {
    about: { enquiry: "Meena Tex" },
    note: "Call with the rate per dozen for kids leggings",
    by: "demo-user-sales",
    dueIn: -2,
    notedDaysAgo: 4,
  },
  {
    about: { customer: "Dheeran Exports" },
    note: "Fix a day for the buyer's factory visit",
    by: "demo-user-owner",
    dueIn: -3,
    notedDaysAgo: 6,
  },
  {
    about: { enquiry: "Annai Garments" },
    note: "Confirm the shades for the repeat order",
    by: "demo-user-sales",
    dueIn: 1,
    notedDaysAgo: 1,
  },
  {
    about: { customer: "Chennai Fashion Hub" },
    note: "Ask when the balance will be paid",
    by: "demo-user-accounts",
    dueIn: 3,
    notedDaysAgo: 2,
  },
  {
    about: { customer: "Kongu School Uniforms" },
    note: "Ask for the size list for the new school year",
    by: "demo-user-sales",
    dueIn: 5,
    notedDaysAgo: 2,
  },
  {
    about: { enquiry: "Rainbow Boutique" },
    note: "Call about the leggings rate",
    by: "demo-user-sales",
    dueIn: -4,
    notedDaysAgo: 7,
    done: { daysAgo: 4, outcome: "Still deciding. Will talk to the partner this week." },
  },
  {
    about: { customer: "Velan Stores" },
    note: "Ask how the vests are selling",
    by: "demo-user-owner",
    dueIn: -2,
    notedDaysAgo: 10,
    done: { daysAgo: 2, outcome: "Selling well. Wants 100 more after Pongal." },
  },
];
