"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { docCompany } from "@/features/documents/queries";
import { person } from "@/features/documents/save";
import { moneyTransaction } from "@/features/payments/settle";
import { todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { formatMoney } from "@/lib/money";
import { diffFields, logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { onceId, savedAlready } from "@/server/once";
import { invoiceLabel } from "./label";
import { oldBill } from "./old-bill";
import { dueDateFor, getInvoice } from "./queries";
import { nextOldNumber, OLD_DUE_FIELDS, oldDueSchema } from "./schemas";
import { canChange } from "./status";

// Bills from before the app, so that everything a customer owes is in one place (plans/08-invoices.md,
// defaults 24 and 25). They are cancelled with cancelInvoiceAction, like an invoice.

const errorState = (message: string, extra?: Partial<FormState>): FormState => ({ status: "error", message, ...extra });

/** Adds an old bill, or changes one (`id`) that no money was set against yet. */
export async function saveOldDueAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("invoices");
  const ctx = await getActionContext("invoices.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const raw = readForm(formData, OLD_DUE_FIELDS);
  const parsed = oldDueSchema(todayIST()).safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { invoiceDate, amount } = parsed.data;
  const { id, stamp, customerId } = readForm(formData, ["id", "stamp", "customerId"]);
  const target = id ? await getInvoice(db, id) : null;
  if (id && target?.kind !== "OPENING_BALANCE") return errorState(t("problems.notFound"), { values: raw });
  if (target && (target.updatedAt.toISOString() !== stamp || !canChange(target))) {
    refresh();
    return errorState(t("problems.changedMeanwhile"), { values: raw });
  }
  const customer = await db.customer.findUnique({ where: { id: target?.customerId ?? customerId } });
  if (!customer) return errorState((await getTranslations("customers"))("notFound"), { values: raw });
  if (customer.deletedAt) return errorState(t("problems.customerDeleted"), { values: raw });
  const company = await docCompany(db, user.companyId);

  const newId = target ? undefined : onceId(user, formData);
  const number = await moneyTransaction(ctx, async (tx) => {
    const before = newId ? await tx.invoice.findUnique({ where: { id: newId }, select: { number: true } }) : null;
    if (before) return { savedAlready: before.number };
    const used = await tx.invoice.findMany({
      where: { kind: "OPENING_BALANCE", number: { startsWith: "OLD-" } },
      select: { number: true },
    });
    const number = parsed.data.number ?? target?.number ?? nextOldNumber(used.map((row) => row.number));
    const dueDate = dueDateFor(invoiceDate, customer.creditDays, company.defaultCreditDays);
    const bill = oldBill({ number, invoiceDate, dueDate, amount: amount.toFixed(2), customer });
    if (target) {
      const { count } = await tx.invoice.updateMany({
        where: { id: target.id, status: "ISSUED", amountPaid: 0, updatedAt: target.updatedAt },
        data: bill,
      });
      if (count === 0) return null;
      const changes = diffFields<Record<string, unknown>>({ ...target, grandTotal: target.grandTotal.toFixed(2) }, bill, ["number", "invoiceDate", "dueDate", "grandTotal"]);
      if (changes) {
        await logActivity(tx, {
          ...person(ctx),
          entityType: "invoice",
          entityId: target.id,
          entityLabel: invoiceLabel({ number, customer }),
          action: "update",
          changes,
        });
      }
      return number;
    }
    const created = await tx.invoice.create({
      data: { ...bill, id: newId, companyId: user.companyId, customerId: customer.id, language: company.docLanguage, createdById: user.id },
      select: { id: true },
    });
    await logActivity(tx, {
      ...person(ctx),
      entityType: "invoice",
      entityId: created.id,
      entityLabel: invoiceLabel({ number, customer }),
      action: "old_due",
      changes: { invoiceDate: [null, invoiceDate.toISOString()], grandTotal: [null, bill.grandTotal] },
    });
    return number;
  });

  if (number !== null && typeof number === "object") return savedAlready(number.savedAlready);
  refresh();
  return number === null
    ? errorState(t("problems.changedMeanwhile"), { values: raw })
    : { status: "success", message: t("oldDueSaved", { number, amount: formatMoney(amount) }) };
}
