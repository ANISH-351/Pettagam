// The address of the quotation list with its search, chip and page: used by the list itself, and to
// come back to the same place from a quotation (?list=…).

export const LIST_SHOWS = ["draft", "sent", "expired", "won", "lost", "mine"] as const;
export type QuoteListShow = (typeof LIST_SHOWS)[number];
export type QuoteListView = { q: string; show: "" | QuoteListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readListView(params: Params): QuoteListView {
  const show = one(params.show);
  return {
    q: one(params.q).slice(0, 100),
    show: LIST_SHOWS.find((known) => known === show) ?? "",
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<QuoteListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function quotesHref(view: Partial<QuoteListView> = {}): string {
  const query = toQuery(view);
  return query ? `/quotes?${query}` : "/quotes";
}

export type QuoteTab = "followUps" | "history";

/** A quotation's page. It remembers the list it was opened from; without `v` it shows the current version. */
export function quoteHref(
  id: string,
  options: { list?: Partial<QuoteListView>; tab?: QuoteTab; v?: number; send?: boolean } = {},
): string {
  const query = new URLSearchParams();
  if (options.v) query.set("v", String(options.v));
  if (options.tab === "history") query.set("tab", "history");
  if (options.send) query.set("send", "1");
  const list = options.list ? toQuery(options.list) : "";
  if (list) query.set("list", list);
  return query.size > 0 ? `/quotes/${id}?${query}` : `/quotes/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so quotesHref() of it can only lead to /quotes. */
export function returnView(params: Params): QuoteListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}

/** A new quotation, empty or already for a customer or an enquiry. */
export function newQuoteHref(from: { customerId: string } | { enquiryId: string } | null = null): string {
  if (!from) return "/quotes/new";
  return "enquiryId" in from ? `/quotes/new?enquiry=${from.enquiryId}` : `/quotes/new?customer=${from.customerId}`;
}
