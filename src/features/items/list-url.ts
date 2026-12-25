// The address of the item list with its search, chip and page: used by the list itself, and to come
// back to the same place after editing an item (?list=…).

export type ItemListView = { q: string; category: string; show: "" | "noHsn" | "deleted"; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readListView(params: Params): ItemListView {
  const show = one(params.show);
  return {
    q: one(params.q).slice(0, 100),
    category: one(params.category).slice(0, 60),
    show: show === "noHsn" || show === "deleted" ? show : "",
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

function toQuery(view: Partial<ItemListView>): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.category) query.set("category", view.category);
  if (view.show) query.set("show", view.show);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  return query.toString();
}

export function itemsHref(view: Partial<ItemListView>): string {
  const query = toQuery(view);
  return query ? `/items?${query}` : "/items";
}

/** An item's form, which remembers the list it was opened from. */
export function editItemHref(id: string, view: Partial<ItemListView> = {}): string {
  const query = toQuery(view);
  return query ? `/items/${id}/edit?${new URLSearchParams({ list: query })}` : `/items/${id}/edit`;
}

/** `?list=…` back to a list address. It is read and rebuilt, so it can only lead to /items. */
export function returnHref(params: Params): string {
  return itemsHref(readListView(Object.fromEntries(new URLSearchParams(one(params.list).slice(0, 500)))));
}
