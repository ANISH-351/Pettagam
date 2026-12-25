import type { Role } from "@/generated/prisma/enums";

// One map of who may do what (PHASE1_PLAN.md §7). Server actions and pages check it;
// the UI uses the same map only to hide buttons. Hiding is never the protection.

const OWNER: Role[] = ["OWNER"];
const ALL: Role[] = ["OWNER", "SALES", "ACCOUNTS", "SUPERVISOR"];

export const PERMISSIONS = {
  // admin
  "settings.manage": OWNER,
  "users.manage": OWNER,
  "activity.view": OWNER,
  // customers (the Supervisor sees customer names only on orders: plans/02-customers.md, Q1)
  "customers.view": ["OWNER", "SALES", "ACCOUNTS"],
  "customers.create": ["OWNER", "SALES"],
  "customers.edit": ["OWNER", "SALES"],
  "customers.editCredit": ["OWNER", "ACCOUNTS"],
  "customers.delete": OWNER,
  "customers.import": OWNER, // import and undo an import (plans/02-customers.md, Q4)
  "customers.viewOutstanding": ["OWNER", "SALES", "ACCOUNTS"],
  // items (the Supervisor sees them without rates: PHASE1_PLAN.md §3, default 9)
  "items.view": ALL,
  "items.viewRates": ["OWNER", "SALES", "ACCOUNTS"],
  "items.manage": ["OWNER", "SALES"],
  "items.delete": OWNER, // delete and restore
  "items.import": OWNER, // import, undo an import, and "Download my items" (plans/03-items.md, default 7)
  // enquiries, quotations, follow-ups
  "enquiries.manage": ["OWNER", "SALES"],
  "enquiries.delete": OWNER, // delete and restore
  "quotations.view": ["OWNER", "SALES", "ACCOUNTS"],
  "quotations.manage": ["OWNER", "SALES"],
  "quotations.deleteAny": OWNER, // a draft that was never sent; others only their own
  "followUps.view": ["OWNER", "SALES", "ACCOUNTS"],
  "followUps.manage": ["OWNER", "SALES", "ACCOUNTS"], // their own; the owner everyone's (features/follow-ups/scope.ts)
  "followUps.viewAll": OWNER,
  // orders
  "orders.view": ALL,
  "orders.manage": ["OWNER", "SUPERVISOR"],
  "orders.convertQuote": ["OWNER", "SALES"],
  "orders.viewPrices": ["OWNER", "SALES", "ACCOUNTS"], // rates, totals, discounts, advances
  "orders.checkRates": OWNER, // confirm the rates of an order the Supervisor wrote (plans/07-orders.md, Q1)
  "orders.cancel": OWNER, // cancel, and open again
  // invoices, payments, cheques, money to receive
  "invoices.view": ["OWNER", "ACCOUNTS"],
  "invoices.manage": ["OWNER", "ACCOUNTS"],
  "invoices.cancel": OWNER,
  "payments.view": ["OWNER", "ACCOUNTS"],
  "payments.manage": ["OWNER", "ACCOUNTS"], // record, cancel, choose the bills, send reminders
  "payments.freeDiscount": OWNER, // a discount without a note (plans/09-payments.md, Q3)
  "cheques.manage": ["OWNER", "ACCOUNTS"],
  // today's summary
  "summary.view": OWNER,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
