// The address of the payment list with its search, chip and page: used by the list itself, and to come back
// to the same place from a receipt (?list=…).

export const PAYMENT_SHOWS = ["all", "month", "cash", "upi", "bank", "cheque", "advance", "cancelled"] as const;
export type PaymentListShow = (typeof PAYMENT_SHOWS)[number];
export type PaymentListView = { q: string; show: PaymentListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readListView(params: Params): PaymentListView {
  const show = one(params.show);
  return {
    q: one(params.q).slice(0, 100),
    show: PAYMENT_SHOWS.find((known) => known === show) ?? "all",
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<PaymentListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== "all") query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function paymentsHref(view: Partial<PaymentListView> = {}): string {
  const query = toQuery(view);
  return query ? `/payments?${query}` : "/payments";
}

/** A receipt's page. It remembers the list it was opened from; `saved`: straight from the form. */
export function paymentHref(id: string, options: { list?: Partial<PaymentListView>; saved?: boolean } = {}): string {
  if (options.saved) return `/payments/${id}?saved=1`;
  const list = options.list ? toQuery(options.list) : "";
  return list ? `/payments/${id}?${new URLSearchParams({ list })}` : `/payments/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so paymentsHref() of it can only lead to /payments. */
export function returnView(params: Params): PaymentListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}

/** The form: empty, for a customer (`by: "cheque"`: another cheque of theirs), for an invoice, or a cancelled receipt once more. */
export function newPaymentHref(from: { customer?: string; by?: "cheque"; invoice?: string; again?: string } = {}): string {
  const query = new URLSearchParams(Object.entries(from).filter((entry): entry is [string, string] => !!entry[1])).toString();
  return query ? `/payments/new?${query}` : "/payments/new";
}
