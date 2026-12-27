// The address of the cheque list with its search, chip and page: used by the list itself, and to come back to
// the same place from a receipt (?cheques=…).

export const CHEQUE_SHOWS = ["week", "hand", "bank", "bounced", "cleared", "all"] as const;
export type ChequeListShow = (typeof CHEQUE_SHOWS)[number];
export type ChequeListView = { q: string; show: ChequeListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

/** The list starts on what is due this week; a search looks through all of them. */
const startOf = (q: string): ChequeListShow => (q ? "all" : "week");

export function readListView(params: Params): ChequeListView {
  const q = one(params.q).slice(0, 100);
  const show = one(params.show);
  return {
    q,
    show: CHEQUE_SHOWS.find((known) => known === show) ?? startOf(q),
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<ChequeListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== startOf(view.q ?? "")) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function chequesHref(view: Partial<ChequeListView> = {}): string {
  const query = toQuery(view);
  return query ? `/cheques?${query}` : "/cheques";
}

/** A cheque has no page of its own: this is its receipt, which remembers the list it was opened from. */
export function chequeHref(paymentId: string, view: Partial<ChequeListView>): string {
  return `/payments/${paymentId}?${new URLSearchParams({ cheques: toQuery(view) || "show=week" })}`;
}

/** The list in `?cheques=…`, or null when the receipt wasn't opened from there. */
export function returnView(params: Params): ChequeListView | null {
  const text = one(params.cheques).slice(0, 500);
  return text ? readListView(Object.fromEntries(new URLSearchParams(text))) : null;
}
