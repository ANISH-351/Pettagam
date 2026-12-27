// The address of the invoice list with its search, chip and page: used by the list itself, and to come
// back to the same place from an invoice (?list=…).

export const LIST_SHOWS = ["unpaid", "overdue", "cheque", "paid", "cancelled", "all"] as const;
export type InvoiceListShow = (typeof LIST_SHOWS)[number];
export type InvoiceListView = { q: string; show: InvoiceListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

/** The list starts on the unpaid invoices; a search looks through all of them. */
const startOf = (q: string): InvoiceListShow => (q ? "all" : "unpaid");

export function readListView(params: Params): InvoiceListView {
  const q = one(params.q).slice(0, 100);
  const show = one(params.show);
  return {
    q,
    show: LIST_SHOWS.find((known) => known === show) ?? startOf(q),
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<InvoiceListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== startOf(view.q ?? "")) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function invoicesHref(view: Partial<InvoiceListView> = {}): string {
  const query = toQuery(view);
  return query ? `/invoices?${query}` : "/invoices";
}

/** An invoice's page. It remembers the list it was opened from. */
export function invoiceHref(id: string, options: { list?: Partial<InvoiceListView> } = {}): string {
  const list = options.list ? toQuery(options.list) : "";
  return list ? `/invoices/${id}?${new URLSearchParams({ list })}` : `/invoices/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so invoicesHref() of it can only lead to /invoices. */
export function returnView(params: Params): InvoiceListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}

/** The form: empty, for a customer, from an order, or once more from a cancelled invoice. */
export function newInvoiceHref(from: { customer?: string; order?: string; again?: string } = {}): string {
  const query = new URLSearchParams(Object.entries(from).filter((entry): entry is [string, string] => !!entry[1])).toString();
  return query ? `/invoices/new?${query}` : "/invoices/new";
}

export const oldDuesHref = (customerId: string): string => `/customers/${customerId}/old-dues`;
