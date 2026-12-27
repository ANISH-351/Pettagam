// The first steps of a new company (PROJECT_SPEC §4, plans/11-dashboard.md, defaults 19 and 20).

export const SETUP_STEPS = ["company", "items", "customers", "quotation"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** Where each one is done. */
const HREF: Record<SetupStep, string> = {
  company: "/settings/company",
  items: "/items",
  customers: "/customers/import",
  quotation: "/quotes/new",
};

export type Setup = { step: SetupStep; href: string; done: boolean }[];

/** Each step gets its tick by itself. Null once all are done: then there is nothing left to show. */
export function setupOf(has: { address: string | null; item: boolean; customer: boolean; quotation: boolean }): Setup | null {
  const done: Record<SetupStep, boolean> = {
    company: !!has.address?.trim(),
    items: has.item,
    customers: has.customer,
    quotation: has.quotation,
  };
  return SETUP_STEPS.every((step) => done[step]) ? null : SETUP_STEPS.map((step) => ({ step, href: HREF[step], done: done[step] }));
}
