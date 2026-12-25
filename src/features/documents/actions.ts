"use server";

import { can } from "@/lib/permissions";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import {
  getDocCustomer,
  getDocItem,
  lastRates,
  searchDocCustomers,
  searchDocItems,
  type DocCustomer,
  type DocItem,
  type LastRate,
} from "./queries";

// What the pickers of a quotation, an order or an invoice ask for while it is being filled in. The Supervisor
// writes orders too: they get names and cities, no numbers and no rates.

const pickerContext = async (): Promise<AppContext | null> =>
  (await getActionContext("quotations.manage")) ??
  (await getActionContext("orders.manage")) ??
  (await getActionContext("invoices.manage"));

export async function searchDocCustomersAction(text: string): Promise<DocCustomer[]> {
  const ctx = await pickerContext();
  return ctx ? searchDocCustomers(ctx.db, String(text), can(ctx.user.role, "customers.view")) : [];
}

/** A customer who turned out to have the number of the "new" one. */
export async function docCustomerAction(id: string): Promise<DocCustomer | null> {
  const ctx = await pickerContext();
  return ctx ? getDocCustomer(ctx.db, String(id), can(ctx.user.role, "customers.view")) : null;
}

export async function searchDocItemsAction(text: string): Promise<{ items: DocItem[]; more: boolean }> {
  const ctx = await pickerContext();
  return ctx ? searchDocItems(ctx.db, String(text), can(ctx.user.role, "items.viewRates")) : { items: [], more: false };
}

/** An item that was just added from inside the form. */
export async function docItemAction(id: string): Promise<DocItem | null> {
  const ctx = await pickerContext();
  return ctx ? getDocItem(ctx.db, String(id), can(ctx.user.role, "items.viewRates")) : null;
}

export async function lastRatesAction(customerId: string): Promise<Record<string, LastRate>> {
  const ctx = await pickerContext();
  return ctx && can(ctx.user.role, "orders.viewPrices") ? lastRates(ctx.db, String(customerId)) : {};
}
