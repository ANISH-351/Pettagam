// The address of the order list with its search, chip and page: used by the list itself, and to come
// back to the same place from an order (?list=…).

export const LIST_SHOWS = ["open", "week", "late", "dispatched", "completed", "cancelled", "all", "rates"] as const;
export type OrderListShow = (typeof LIST_SHOWS)[number];
export type OrderListView = { q: string; show: OrderListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

/** The list starts on the open orders; a search looks through all of them. */
const startOf = (q: string): OrderListShow => (q ? "all" : "open");

export function readListView(params: Params): OrderListView {
  const q = one(params.q).slice(0, 100);
  const show = one(params.show);
  return {
    q,
    show: LIST_SHOWS.find((known) => known === show) ?? startOf(q),
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<OrderListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== startOf(view.q ?? "")) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function ordersHref(view: Partial<OrderListView> = {}): string {
  const query = toQuery(view);
  return query ? `/orders?${query}` : "/orders";
}

/** An order's page. It remembers the list it was opened from. */
export function orderHref(id: string, options: { list?: Partial<OrderListView> } = {}): string {
  const list = options.list ? toQuery(options.list) : "";
  return list ? `/orders/${id}?${new URLSearchParams({ list })}` : `/orders/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so ordersHref() of it can only lead to /orders. */
export function returnView(params: Params): OrderListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}

export const newOrderHref = (customerId?: string): string => (customerId ? `/orders/new?customer=${customerId}` : "/orders/new");
