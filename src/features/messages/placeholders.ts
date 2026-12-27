// The words in { } brackets of a WhatsApp message (plans/06-quotations.md, 08-invoices.md, 09-payments.md and
// 11-dashboard.md, each §3). Used by the settings form, its check on the server, and the panel that shows a message before it is sent.

/** The messages, with the words each can use. */
export const PLACEHOLDERS = {
  QUOTATION_SEND: ["customer_name", "number", "amount", "valid_until", "link", "company_name"],
  INVOICE_SEND: ["customer_name", "number", "amount", "balance", "due_date", "link", "company_name"],
  PAYMENT_REMINDER: ["customer_name", "amount", "bills", "due_date", "link", "upi_link", "company_name"],
  DAILY_SUMMARY: ["company_name", "date", "enquiries", "quotes", "quotes_amount", "orders", "orders_amount", "received", "pending", "overdue"],
} as const;
export type MessageKey = keyof typeof PLACEHOLDERS;
export const TEMPLATE_KEYS = Object.keys(PLACEHOLDERS) as MessageKey[];

export type Placeholder<K extends MessageKey = MessageKey> = (typeof PLACEHOLDERS)[K][number];
export type ValuesOf<K extends MessageKey> = Record<Placeholder<K>, string>;

export const inBrackets = (name: string) => `{${name}}`;

/** Room is left for the words that get filled in: a whole message may have 1500 letters. */
export const TEMPLATE_MAX = 1000;

const BRACKETS = /\{([^{}]*)\}/g;

/** Fills a text. A placeholder nobody knows stays as it is, so the mistake can be seen. */
export function fillTemplate<K extends MessageKey>(_key: K, text: string, values: ValuesOf<K>): string {
  return text.replace(BRACKETS, (whole, name: string) =>
    Object.hasOwn(values, name.trim()) ? values[name.trim() as Placeholder<K>] : whole,
  );
}

export type TemplateProblem = { kind: "noLink" } | { kind: "unknown"; placeholder: string };

/** Placeholders that need not stand in the text the app comes with. */
export const EXTRA: readonly Placeholder[] = ["upi_link"];

/** The summary goes to the owner: it has nothing to open. */
const hasLink = (key: MessageKey) => (PLACEHOLDERS[key] as readonly string[]).includes("link");

/** What has to be put right before a text can be saved. `{upi_link}` leads to the same page, at "How to pay". */
export function templateProblem(key: MessageKey, text: string): TemplateProblem | null {
  const used = [...text.matchAll(BRACKETS)].map((match) => match[1].trim());
  const unknown = used.find((name) => !(PLACEHOLDERS[key] as readonly string[]).includes(name));
  if (unknown !== undefined) return { kind: "unknown", placeholder: inBrackets(unknown) };
  return !hasLink(key) || used.includes("link") || used.includes("upi_link") ? null : { kind: "noLink" };
}
