import { AGES, type Age } from "./ageing";

// The address of "Money to receive" with its search, chip, age and page.

export const MONEY_SHOWS = ["all", "overdue", "reminded"] as const;
export type MoneyShow = (typeof MONEY_SHOWS)[number];
export type MoneyView = {
  q: string;
  show: MoneyShow;
  /** One part of the bar: only customers with bills of that age. */
  age: Age | null;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export function readMoneyView(params: Params): MoneyView {
  const [show, age] = [one(params.show), one(params.age)];
  return {
    q: one(params.q).slice(0, 100),
    show: MONEY_SHOWS.find((known) => known === show) ?? "all",
    age: AGES.find((known) => known === age) ?? null,
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
}

export function moneyHref(view: Partial<MoneyView> = {}): string {
  const query = new URLSearchParams();
  if (view.q) query.set("q", view.q);
  if (view.show && view.show !== "all") query.set("show", view.show);
  if (view.age) query.set("age", view.age);
  if (view.page && view.page > 1) query.set("page", String(view.page));
  const text = query.toString();
  return text ? `/money?${text}` : "/money";
}
