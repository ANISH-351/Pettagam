"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { DuplicateMatch } from "@/features/customers/queries";
import { getSeller } from "@/features/documents/seller";
import { parseLines, rateSummary, type LineValues } from "@/features/documents/lines";
import { docCompany } from "@/features/documents/queries";
import {
  addCustomer,
  checkCustomer,
  checkDocumentLines,
  documentRows,
  lineChanges,
  person,
  rememberRates,
  sameCustomers,
  type LineText,
} from "@/features/documents/save";
import { NEW_CUSTOMER_FIELDS } from "@/features/documents/schemas";
import { docTax } from "@/features/documents/tax";
import { deductionOn, freeInvoice, moneyFor, moneyTransaction, settleWithAdvances } from "@/features/payments/settle";
import type { Unit } from "@/generated/prisma/enums";
import { todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { formatMoney, type MoneyValue } from "@/lib/money";
import { can } from "@/lib/permissions";
import { formatQty } from "@/lib/quantity";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedErrors, translatedFieldErrors } from "@/server/form-errors";
import { takeNextNumber } from "@/server/numbering";
import { onceId, savedAlready } from "@/server/once";
import type { ScopedTx } from "@/server/tenant";
import { closeLinks } from "@/server/public-links";
import { billTo } from "./document";
import { billedStamp, orderItemOf } from "./from-order";
import { giveInvoice } from "./give";
import { invoiceLabel } from "./label";
import { billableOrder, getInvoice, neighbours, recountBilled, type BillableOrder } from "./queries";
import { cancelInvoiceSchema, INVOICE_FIELDS, invoiceDateProblem, invoiceSchema } from "./schemas";
import { canChange } from "./status";

export type InvoiceFormData = {
  /** The saved invoice. */
  id?: string;
  /** Customers with the same mobile or GSTIN as the new one: the form asks which it is. */
  duplicates?: DuplicateMatch[];
};
export type InvoiceFormState = FormState<InvoiceFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

/** Something is no longer as the person saw it; the whole transaction is taken back. */
class Refused extends Error {
  constructor(
    readonly problem: "changedMeanwhile" | "billedMeanwhile" | "orderCancelled" | "hasDeduction" | "savedAlready",
    readonly fieldErrors?: Record<string, string>,
    /** The receipt with TDS or a discount. */
    readonly receipt?: string,
  ) {
    super(problem);
  }
}

type HistoryLine = Parameters<typeof rateSummary>[0] & {
  itemId: string;
  name: string;
  description: string | null;
  unit: Unit;
  qty: MoneyValue;
};

const lineText = (line: HistoryLine, unit: string): LineText => ({
  itemId: line.itemId,
  name: line.name,
  description: line.description,
  texts: { qty: `${formatQty(line.qty)} ${unit}`, rate: rateSummary(line) },
});

/** Which line of the order each invoice line bills; null when the form names one that isn't there (any more). */
function orderLinesOf(values: LineValues[], order: BillableOrder | null): (string | null)[] | null {
  const seen = new Set<string>();
  const result: (string | null)[] = [];
  for (const { key, itemId } of values) {
    const id = orderItemOf(key);
    if (id !== null) {
      const line = order?.items.find((one) => one.id === id);
      if (!line || line.itemId !== itemId || seen.has(id)) return null;
      seen.add(id);
    }
    result.push(id);
  }
  return result;
}

// ── Save: a new invoice, or a change to one the buyer doesn't have yet ──

export async function saveInvoiceAction(_previous: InvoiceFormState, formData: FormData): Promise<InvoiceFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("invoices");
  const ctx = await getActionContext("invoices.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const today = todayIST();

  // What is being saved, and from which order
  const { id, stamp, orderId, billed, customerId, lines: json } = readForm(formData, [
    "id", "stamp", "orderId", "billed", "customerId", "lines",
  ]);
  const newId = id ? undefined : onceId(user, formData);
  const savedBefore = (tx: Pick<ScopedTx, "invoice"> = db) =>
    newId ? tx.invoice.findUnique({ where: { id: newId }, select: { id: true, number: true } }) : null;
  const before = await savedBefore();
  if (before) return savedAlready(before.number, { id: before.id });
  const raw = readForm(formData, [...INVOICE_FIELDS, ...NEW_CUSTOMER_FIELDS, "customerId"]);
  const target = id ? await getInvoice(db, id) : null;
  if (id && target?.kind !== "TAX_INVOICE") return errorState(t("problems.notFound"));
  if (target && !canChange(target)) return errorState(t("problems.cantChange"));
  if (target && target.updatedAt.toISOString() !== stamp) return errorState(t("problems.changedMeanwhile"));
  const wantedOrder = target ? target.orderId : orderId || null;
  const order = wantedOrder ? await billableOrder(db, wantedOrder) : null;
  if (wantedOrder && !order) return errorState(t("problems.orderGone"));
  if (order?.status === "CANCELLED") return errorState(t("problems.orderCancelled"));
  if (order?.ratesToCheck && !target) return errorState(t("problems.ratesToCheck"));
  if (order && order.customerId !== customerId) return errorState(t("problems.orderChanged"));
  if ((order?.customer ?? target?.customer)?.deletedAt) return errorState(t("problems.customerDeleted"));

  const typed = parseLines(json);
  if (!typed) return errorState(te("generic"), { values: raw });
  const orderLines = orderLinesOf(typed, order);
  if (!orderLines) return errorState(t("problems.orderChanged"), { values: raw });

  // Whom it is for: the customer of the order, or the picked one
  const wantedId = order?.customerId ?? customerId;
  const party =
    wantedId || can(user.role, "customers.create")
      ? await checkCustomer(db, wantedId, raw)
      : { known: null, added: null, errors: { customerId: te("required") } };

  const already = new Set([...(order?.items ?? []), ...(target?.items ?? [])].map((line) => line.itemId));
  const { lines, items, errors: lineErrors } = await checkDocumentLines(db, typed, already);
  const parsed = invoiceSchema.safeParse(raw);
  const dateProblem = parsed.success
    ? invoiceDateProblem(parsed.data.invoiceDate, today, await neighbours(db, target ?? undefined), target?.invoiceDate)
    : null;
  const fieldErrors = {
    ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
    ...(dateProblem ? await translatedErrors({ invoiceDate: dateProblem }) : {}),
    ...lineErrors,
    ...party.errors,
  };
  if (!parsed.success || Object.keys(fieldErrors).length > 0) {
    return errorState(te("formHasErrors"), { fieldErrors, values: raw });
  }
  const { data } = parsed;
  const { known, added } = party;
  if (added && formData.get("confirmDuplicate") !== "1") {
    const duplicates = await sameCustomers(db, added);
    if (duplicates.length > 0) {
      return errorState((await getTranslations("customers"))("duplicateFound"), { values: raw, data: { duplicates } });
    }
  }

  // The totals, always worked out here
  const company = await docCompany(db, user.companyId);
  const result = documentRows(user.companyId, lines, items, docTax(known ?? added, company));
  if (!result) return errorState(te("formHasErrors"), { fieldErrors: { lines: te("amountTooLarge") }, values: raw });
  const { totals } = result;
  const rows = result.rows.map((row, index) => ({ ...row, orderItemId: orderLines[index] }));
  const tu = await getTranslations("units");
  const texts = lineChanges(
    (target?.items ?? []).map((line) => lineText(line, tu(line.unit))),
    rows.map((row) => lineText(row, tu(row.unit))),
  );

  let done: { id: string; number: string; advance: string };
  try {
    done = await moneyTransaction(ctx, async (tx) => {
      if (await savedBefore(tx)) throw new Refused("savedAlready"); // the same form, a moment earlier
      if (order) {
        await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${order.id} AND companyId = ${user.companyId} FOR UPDATE`;
        const now = await billableOrder(tx, order.id);
        if (!now || now.status === "CANCELLED") throw new Refused("orderCancelled");
        // Did a colleague bill something, or change the lines, since this form was opened?
        if (billedStamp(now.items) !== billed || now.customerId !== order.customerId) throw new Refused("billedMeanwhile");
      }
      const late = invoiceDateProblem(data.invoiceDate, today, await neighbours(tx, target ?? undefined), target?.invoiceDate);
      if (late) throw new Refused("changedMeanwhile", { invoiceDate: late });

      const customer = known ?? (await addCustomer(tx, ctx, added!));
      const buyer = await tx.customer.findUniqueOrThrow({ where: { id: customer.id } });
      const values = { ...data, ...totals, ...billTo(buyer), customerId: customer.id };
      let saved: { id: string; number: string };
      if (target) {
        const { count } = await tx.invoice.updateMany({
          where: { id: target.id, status: "ISSUED", givenAt: null, updatedAt: target.updatedAt },
          data: values,
        });
        if (count === 0) throw new Refused("changedMeanwhile");
        saved = target;
        const receipt = await deductionOn(tx, target.id);
        if (receipt) throw new Refused("hasDeduction", undefined, receipt);
        await freeInvoice(tx, target.id);
        await tx.invoiceItem.deleteMany({ where: { invoiceId: target.id } });
      } else {
        const number = await takeNextNumber(tx, user.companyId, "INVOICE", company.invoicePrefix, data.invoiceDate);
        saved = await tx.invoice.create({
          data: {
            ...values,
            id: newId,
            companyId: user.companyId,
            number,
            ownNumber: number,
            orderId: order?.id ?? null,
            language: company.docLanguage,
            balanceDue: totals.grandTotal,
            createdById: user.id,
          },
          select: { id: true, number: true },
        });
      }
      await tx.invoiceItem.createMany({ data: rows.map((row) => ({ ...row, invoiceId: saved.id })) });
      if (order) await recountBilled(tx, order.id);
      await rememberRates(tx, {
        companyId: user.companyId,
        customerId: customer.id,
        type: "invoice",
        number: saved.number,
        date: data.invoiceDate,
        lines: rows,
      });
      const advance = await settleWithAdvances(tx, {
        id: saved.id,
        companyId: user.companyId,
        customerId: customer.id,
        orderId: order?.id ?? null,
        grandTotal: totals.grandTotal,
      });

      const earlier = target
        ? {
            ...target,
            customer: target.customer.name,
            grandTotal: target.grandTotal.toFixed(2),
            amountPaid: target.amountPaid.toFixed(2),
          }
        : null;
      const after = { ...data, customer: customer.name, grandTotal: totals.grandTotal, amountPaid: advance.toFixed(2) };
      const changes: Changes = earlier
        ? {
            ...diffFields(earlier, after, [
              "customer", "invoiceDate", "dueDate", "buyerPoNumber", "shipToAddress", "notes", "terms", "grandTotal", "amountPaid",
            ]),
            ...texts,
          }
        : {
            ...(order ? { order: [null, order.number] } : {}),
            invoiceDate: [null, data.invoiceDate.toISOString()],
            dueDate: [null, data.dueDate.toISOString()],
            grandTotal: [null, totals.grandTotal],
            ...(advance.isZero() ? {} : { amountPaid: [null, advance.toFixed(2)] }),
            ...texts,
          };
      if (Object.keys(changes).length > 0) {
        await logActivity(tx, {
          ...person(ctx),
          entityType: "invoice",
          entityId: saved.id,
          entityLabel: invoiceLabel({ number: saved.number, customer }),
          action: target ? "update" : "create",
          changes,
        });
      }
      return { id: saved.id, number: saved.number, advance: advance.toFixed(2) };
    });
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    if (error.problem === "savedAlready") {
      const meanwhile = await savedBefore();
      return savedAlready(meanwhile?.number ?? null, { id: meanwhile?.id });
    }
    if (error.fieldErrors) {
      return errorState(te("formHasErrors"), { fieldErrors: await translatedErrors(error.fieldErrors), values: raw });
    }
    return errorState(t(`problems.${error.problem}`, { receipt: error.receipt ?? "" }), { values: raw });
  }

  refresh();
  const message = t("saved", { number: done.number });
  return {
    status: "success",
    message: Number(done.advance) > 0 ? `${message} · ${t("advanceTaken", { amount: formatMoney(done.advance) })}` : message,
    data: { id: done.id },
  };
}

/** What we still hold for the customer picked in the form of a direct invoice: "149625.00". */
export async function heldMoneyAction(customerId: string): Promise<string> {
  const ctx = await getActionContext("invoices.manage");
  return ctx ? (await moneyFor(ctx.db, { customerId: String(customerId), orderId: null })).toFixed(2) : "0.00";
}

// ── Mark as given, cancel, switch off the link ──

/** Handed over, mailed …: from now on it stays as it is. `stamp` is what the person saw. */
export async function markGivenAction(input: { id: string; stamp: string }): Promise<FormState> {
  const t = await getTranslations("invoices");
  const ctx = await getActionContext("invoices.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const invoice = await getInvoice(ctx.db, String(input.id));
  if (invoice?.kind !== "TAX_INVOICE") return errorState(t("problems.notFound"));
  const seller = await getSeller(ctx.db, ctx.user.companyId);
  const given = await ctx.db.$transaction((tx) => giveInvoice(tx, ctx, invoice, seller, String(input.stamp), "mark"));
  refresh();
  return given
    ? { status: "success", message: t("markedGiven", { number: invoice.number }) }
    : errorState(t("problems.changedMeanwhile"));
}

/** Our own invoice, or an old bill. It keeps its number; its goods and its advance are free again. */
export async function cancelInvoiceAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("invoices");
  const ctx = await getActionContext("invoices.cancel");
  if (!ctx) return errorState(te("noPermission"));
  const raw = readForm(formData, ["reason"]);
  const parsed = cancelInvoiceSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { id } = readForm(formData, ["id"]);
  const invoice = await getInvoice(ctx.db, id);
  if (!invoice) return errorState(t("problems.notFound"), { values: raw });

  const { reason } = parsed.data;
  const done = await moneyTransaction(ctx, async (tx) => {
    // An order is always locked before its invoices, here as in saveInvoiceAction.
    if (invoice.orderId) await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${invoice.orderId} FOR UPDATE`;
    const receipt = await deductionOn(tx, invoice.id);
    if (receipt) return { receipt };
    const { count } = await tx.invoice.updateMany({
      where: { id: invoice.id, status: "ISSUED" },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
    if (count === 0) return false;
    await freeInvoice(tx, invoice.id);
    if (invoice.orderId) await recountBilled(tx, invoice.orderId);
    await logActivity(tx, {
      ...person(ctx),
      entityType: "invoice",
      entityId: invoice.id,
      entityLabel: invoiceLabel(invoice),
      action: "status",
      changes: { status: ["ISSUED", "CANCELLED"], cancelReason: [null, reason] },
    });
    return true;
  });
  refresh();
  if (typeof done === "object") return errorState(t("problems.hasDeduction", { receipt: done.receipt }), { values: raw });
  return done
    ? { status: "success", message: t("cancelled", { number: invoice.number }) }
    : errorState(t("problems.changedMeanwhile"), { values: raw });
}

export async function switchOffInvoiceLinkAction(id: string): Promise<FormState> {
  const ctx = await getActionContext("invoices.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const invoice = await getInvoice(ctx.db, String(id));
  if (!invoice) return errorState((await getTranslations("invoices"))("problems.notFound"));
  await ctx.db.$transaction(async (tx) => {
    const count = await closeLinks(tx, { kind: "invoice", id: invoice.id });
    if (count === 0) return; // off already
    await logActivity(tx, {
      ...person(ctx),
      entityType: "invoice",
      entityId: invoice.id,
      entityLabel: invoiceLabel(invoice),
      action: "link_off",
    });
  });
  refresh();
  return { status: "success", message: (await getTranslations("sending"))("linkOffDone") };
}
