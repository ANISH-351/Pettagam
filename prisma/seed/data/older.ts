// Made-up bills from before the app, all paid: they give the chart on Home its six bars. What is open, its ages
// and who is overdue stay as they are in invoices.ts. The months count back from the month the demo data is
// loaded in, so that each of the five before it has its money, whatever the day.

export type DemoOlder = {
  /** Name of a demo customer (data/customers.ts). */
  customer: string;
  /** The bill's own number, from the books before the app. */
  number: string;
  amount: string;
  /** Paid on this day of the month so many months ago; at most the 28th. */
  monthsAgo: 1 | 2 | 3 | 4 | 5;
  day: number;
  mode: "CASH" | "UPI" | "BANK_TRANSFER";
  reference?: string;
};

/** How long before the payment the bill was written. */
export const OLDER_BILL_DAYS = 34;

export const DEMO_OLDER: DemoOlder[] = [
  { customer: "Annai Garments", number: "302", amount: "148500.00", monthsAgo: 5, day: 9, mode: "BANK_TRANSFER", reference: "NEFT N190447812" },
  { customer: "Bhavani Textiles", number: "309", amount: "236250.00", monthsAgo: 5, day: 24, mode: "BANK_TRANSFER", reference: "RTGS R205118340" },
  { customer: "Cauvery Kids Wear", number: "314", amount: "92400.00", monthsAgo: 4, day: 7, mode: "UPI", reference: "UPI 521907714430" },
  { customer: "Chennai Fashion Hub", number: "319", amount: "417900.00", monthsAgo: 4, day: 21, mode: "BANK_TRANSFER", reference: "RTGS R233905127" },
  { customer: "Annai Garments", number: "328", amount: "176400.00", monthsAgo: 3, day: 9, mode: "BANK_TRANSFER", reference: "NEFT N252660915" },
  { customer: "Bhavani Textiles", number: "334", amount: "264600.00", monthsAgo: 3, day: 23, mode: "BANK_TRANSFER", reference: "RTGS R266417083" },
  { customer: "Garden City Apparels", number: "339", amount: "523950.00", monthsAgo: 2, day: 8, mode: "BANK_TRANSFER", reference: "RTGS R281736644" },
  { customer: "Cauvery Kids Wear", number: "344", amount: "48500.00", monthsAgo: 2, day: 20, mode: "CASH" },
  { customer: "Chennai Fashion Hub", number: "352", amount: "358050.00", monthsAgo: 1, day: 6, mode: "BANK_TRANSFER", reference: "RTGS R310228519" },
  { customer: "Annai Garments", number: "357", amount: "231000.00", monthsAgo: 1, day: 17, mode: "BANK_TRANSFER", reference: "NEFT N321904476" },
];
