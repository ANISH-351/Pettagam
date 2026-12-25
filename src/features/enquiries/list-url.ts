// The address of the enquiry list with its search, chip and page: used by the list itself, and to
// come back to the same place from an enquiry (?list=…).

export const LIST_SHOWS = ["new", "quoted", "won", "lost", "mine", "deleted"] as const;
export type EnquiryListShow = (typeof LIST_SHOWS)[number];
export type EnquiryListView = { q: string; show: "" | EnquiryListShow; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readListView(params: Params): EnquiryListView {
  const show = one(params.show);
  return {
    q: one(params.q).slice(0, 100),
    show: LIST_SHOWS.find((known) => known === show) ?? "",
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<EnquiryListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function enquiriesHref(view: Partial<EnquiryListView> = {}): string {
  const query = toQuery(view);
  return query ? `/enquiries?${query}` : "/enquiries";
}

/** An enquiry's page, which remembers the list it was opened from. Its first tab, Follow-ups, needs no `tab`. */
export function enquiryHref(id: string, view: Partial<EnquiryListView> = {}, tab?: "history"): string {
  const query = new URLSearchParams();
  if (tab) query.set("tab", tab);
  const list = toQuery(view);
  if (list) query.set("list", list);
  return query.size > 0 ? `/enquiries/${id}?${query}` : `/enquiries/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so enquiriesHref() of it can only lead to /enquiries. */
export function returnView(params: Params): EnquiryListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}
