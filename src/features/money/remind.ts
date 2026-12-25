import "server-only";
import { getTranslations } from "next-intl/server";
import { docCompany } from "@/features/documents/queries";
import { person } from "@/features/documents/save";
import { invoiceLabel } from "@/features/invoices/label";
import { messageTexts } from "@/features/messages/queries";
import type { ValuesOf } from "@/features/messages/placeholders";
import type { Language } from "@/generated/prisma/enums";
import { languageToLocale } from "@/i18n/config";
import { formatDate, toBusinessDate, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { logActivity } from "@/server/activity-log";
import type { AppContext } from "@/server/auth/current-user";
import { documentLinks, openLink, statementLinks, type DocumentLinks, type LinkSubject } from "@/server/public-links";
import type { ScopedDb } from "@/server/tenant";
import { MESSAGE_MAX, sendWhatsApp } from "@/server/whatsapp/send";
import { askFor, buyerHas } from "./ageing";
import { lastReminders } from "./queries";
import type { RemindProblem } from "./reminder";

/** One reminder, ready for the panel. */
export type Reminder = {
  customer: { id: string; name: string };
  /** Only this bill; null = all that the customer has to pay now. */
  invoiceId: string | null;
  phone: string | null;
  language: Language;
  /** What it asks for, also checked when it is sent. */
  amount: string;
  overdue: boolean;
  values: Record<Language, ValuesOf<"PAYMENT_REMINDER">>;
  /** Open invoices the buyer doesn't have yet: they aren't asked for. */
  notGiven: { id: string; number: string }[];
  remindedToday: boolean;
};

export type ReminderTexts = Record<Language, string>;

const LANGUAGES = ["EN", "TA"] as const;

const billSelect = {
  id: true,
  customerId: true,
  kind: true,
  number: true,
  givenAt: true,
  dueDate: true,
  balanceDue: true,
  language: true,
} as const;

/** Bills in the order they are asked for. */
const openBillsOf = (db: Pick<ScopedDb, "invoice">, customerIds: string[]) =>
  db.invoice.findMany({
    where: { customerId: { in: customerIds }, status: "ISSUED", balanceDue: { gt: 0 } },
    select: billSelect,
    orderBy: [{ dueDate: "asc" }, { invoiceDate: "asc" }, { id: "asc" }],
  });
type OpenBill = Awaited<ReturnType<typeof openBillsOf>>[number];

/** The buyer gets the page of the invoice when it is about that one alone. An old bill has no page of its own. */
const subjectOf = (customerId: string, invoice: Pick<OpenBill, "id" | "kind"> | null): LinkSubject =>
  invoice?.kind === "TAX_INVOICE" ? { kind: "invoice", id: invoice.id } : { kind: "statement", id: customerId };

/** What is asked for: one bill, or what is overdue, or all that is open. */
function asked(bills: OpenBill[], invoiceId: string | null, today: Date) {
  const theirs = bills.filter(buyerHas);
  return askFor(invoiceId ? theirs.filter((bill) => bill.id === invoiceId) : theirs, today);
}

type Whom = { id: string; name: string; contactPerson: string | null; phone: string | null; whatsappPhone: string | null };

/**
 * The reminders of some customers, by customer. Whoever has nothing to pay, or has only bills they don't know
 * of yet, is there too, with an empty amount: the panel says why.
 */
export async function remindersFor(
  { db, user }: Pick<AppContext, "db" | "user">,
  customers: Whom[],
  invoiceId: string | null = null,
): Promise<Reminder[]> {
  if (customers.length === 0) return [];
  const ids = customers.map(({ id }) => id);
  const today = todayIST();
  const [bills, reminded, company, en, ta] = await Promise.all([
    openBillsOf(db, ids),
    lastReminders(db, ids),
    docCompany(db, user.companyId),
    getTranslations({ locale: "en", namespace: "messageTemplates" }),
    getTranslations({ locale: "ta", namespace: "messageTemplates" }),
  ]);
  const only = invoiceId ? (bills.find((bill) => bill.id === invoiceId) ?? null) : null;
  const links: Map<string, DocumentLinks> =
    only && only.kind === "TAX_INVOICE"
      ? new Map([[only.customerId, await documentLinks(db, subjectOf(only.customerId, only))]])
      : await statementLinks(db, ids);

  return customers.map((customer) => {
    const own = bills.filter((bill) => bill.customerId === customer.id);
    const ask = asked(own, invoiceId, today);
    const last = reminded.get(customer.id);
    const valuesIn = (language: Language) => {
      const url = links.get(customer.id)?.[language].url ?? "";
      const t = language === "TA" ? ta : en;
      return {
        customer_name: customer.contactPerson ?? customer.name,
        amount: ask ? formatMoney(ask.amount) : "",
        bills: ask ? (ask.bills.length === 1 ? ask.bills[0].number : t("bills", { count: ask.bills.length })) : "",
        due_date: ask ? formatDate(ask.dueDate) : "",
        link: url,
        upi_link: `${url}#pay`,
        company_name: user.companyName,
      };
    };
    return {
      customer: { id: customer.id, name: customer.name },
      invoiceId,
      phone: customer.whatsappPhone ?? customer.phone,
      language: only?.kind === "TAX_INVOICE" ? only.language : company.docLanguage,
      amount: ask?.amount.toFixed(2) ?? "",
      overdue: ask?.overdue ?? false,
      values: Object.fromEntries(LANGUAGES.map((language) => [language, valuesIn(language)])) as Reminder["values"],
      notGiven: invoiceId ? [] : own.filter((bill) => !buyerHas(bill)).map(({ id, number }) => ({ id, number })),
      remindedToday: last !== undefined && toBusinessDate(last).getTime() === today.getTime(),
    };
  });
}

export async function reminderTexts(db: ScopedDb): Promise<ReminderTexts> {
  const texts = await messageTexts(db, "PAYMENT_REMINDER");
  return { EN: texts.EN.text, TA: texts.TA.text };
}

/** Notes the reminder, makes its link work, and returns the address that opens WhatsApp with the message. */
export async function sendReminder(
  ctx: Pick<AppContext, "db" | "user">,
  input: { customerId: string; invoiceId: string | null; amount: string; language: Language; message: string },
): Promise<{ problem: RemindProblem } | { whatsappUrl: string }> {
  const { db } = ctx;
  const { customerId, invoiceId, language } = input;
  const customer = await db.customer.findUnique({ where: { id: customerId } });
  if (!customer) return { problem: "notFound" };
  if (customer.deletedAt) return { problem: "customerDeleted" };
  const to = customer.whatsappPhone ?? customer.phone;
  if (!to) return { problem: "noMobile" };
  const text = input.message.trim().slice(0, MESSAGE_MAX);
  if (!text) return { problem: "noMessage" };

  return db.$transaction(async (tx) => {
    const bills = await openBillsOf(tx, [customerId]);
    const ask = asked(bills, invoiceId, todayIST());
    if (!ask) return { problem: "nothingOpen" as const };
    // Somebody recorded a payment since the message was written: its amount is wrong now.
    if (ask.amount.toFixed(2) !== input.amount) return { problem: "changedMeanwhile" as const };
    const only = invoiceId ? ask.bills[0] : null;
    await openLink(tx, subjectOf(customerId, only), { ...person(ctx), language });
    const t = await getTranslations({ locale: languageToLocale(language), namespace: "messageTemplates" });
    const changes = {
      amount: [null, input.amount] as [null, string],
      bills: [null, ask.bills.length === 1 ? ask.bills[0].number : t("bills", { count: ask.bills.length })] as [null, string],
    };
    if (only) {
      await logActivity(tx, {
        ...person(ctx),
        entityType: "invoice",
        entityId: only.id,
        entityLabel: invoiceLabel({ number: only.number, customer }),
        action: "reminder",
        changes: { sentTo: [null, to], amount: changes.amount },
      });
    }
    // Always on the customer too: "Reminded 3 days ago" is read from here.
    const whatsappUrl = await sendWhatsApp(
      tx,
      { to, text },
      { ...person(ctx), entityType: "customer", entityId: customerId, entityLabel: customer.name, action: "reminder", changes },
    );
    return { whatsappUrl };
  });
}
