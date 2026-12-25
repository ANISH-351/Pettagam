// The address of the Follow-ups screen with its view, search, person and page: used by the list
// itself, and to come back to the same place from a follow-up (?list=…).

export const FOLLOW_UP_VIEWS = ["today", "overdue", "upcoming", "done"] as const;
export type FollowUpView = (typeof FOLLOW_UP_VIEWS)[number];

/** The owner's own follow-ups, as a choice in the list of people. */
export const MINE = "mine";

export type FollowUpListView = {
  show: FollowUpView;
  q: string;
  /** "" = everyone, MINE, or a user id. Only the owner's list looks at it. */
  person: string;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readListView(params: Params): FollowUpListView {
  const show = one(params.show);
  return {
    show: FOLLOW_UP_VIEWS.find((known) => known === show) ?? "today",
    q: one(params.q).slice(0, 100),
    person: one(params.person).slice(0, 64),
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<FollowUpListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== "today") query.set("show", view.show);
  if (view.person) query.set("person", view.person);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function followUpsHref(view: Partial<FollowUpListView> = {}): string {
  const query = toQuery(view);
  return query ? `/follow-ups?${query}` : "/follow-ups";
}

/** A follow-up's page, which remembers the list it was opened from. */
export function followUpHref(id: string, view: Partial<FollowUpListView> = {}): string {
  const query = toQuery(view);
  return query ? `/follow-ups/${id}?${new URLSearchParams({ list: query })}` : `/follow-ups/${id}`;
}

/** The list in `?list=…`. It is read and rebuilt, so followUpsHref() of it can only lead to /follow-ups. */
export function returnView(params: Params): FollowUpListView {
  return readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500))));
}
