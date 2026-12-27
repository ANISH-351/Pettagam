"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { DuplicateMatch } from "@/features/customers/queries";
import { lineErrorKey, parseLines, rateSummary } from "@/features/documents/lines";
import { docCompany, docItemSelect, lastRates } from "@/features/documents/queries";
import {
  addCustomer,
  checkCustomer,
  checkDocumentLines,
  documentRows,
  lineChanges,
  money,
  person,
  rememberRates,
  sameCustomers,
  type LineText,
} from "@/features/documents/save";
import { NEW_CUSTOMER_FIELDS } from "@/features/documents/schemas";
import { docTax } from "@/features/documents/tax";
import { liveInvoices } from "@/features/invoices/queries";
import { currentVersion, getQuotation } from "@/features/quotations/queries";
import { canMove as quotationCanMove } from "@/features/quotations/status";
import { taxIsCurrent } from "@/features/quotations/tax-check";
import type { Unit } from "@/generated/prisma/enums";
import { todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import type { MoneyValue } from "@/lib/money";
import { can } from "@/lib/permissions";
import { formatQty } from "@/lib/quantity";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { takeNextNumber } from "@/server/numbering";
import { isTaken, onceId, savedAlready } from "@/server/once";
import type { ScopedTx } from "@/server/tenant";
import { putInRates } from "./hidden-rates";
import { billedProblems, savedLines } from "./kept-lines";
import { orderLabel } from "./label";
import { getOrder, hasReceipts, isBilled, orderPrices, stepBefore, type OrderPrices } from "./queries";
import { cancelSchema, FROM_QUOTE_FIELDS, fromQuoteSchema, ORDER_FIELDS, orderSchema } from "./schemas";
import { canMove, customerIsFixed, isOpen, isStep, liveOrder, type OrderStep } from "./status";
import { quotationIsFree, winForOrder } from "./with-quotation";

export type OrderFormData = {
  /** The saved order. */
  id?: string;
  /** Customers with the same mobile or GSTIN as the new one: the form asks which it is. */
  duplicates?: DuplicateMatch[];
};
export type OrderFormState = FormState<OrderFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

/** Something changed between reading and saving; the whole transaction is taken back. */
class Outdated extends Error {}

// ── The history of an order ──
// Quantity and rate are separate entries, so the Supervisor's history can leave the rates out.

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

// ── Save: a new order, or a change to one that is still open ──

export async function saveOrderAction(_previous: OrderFormState, formData: FormData): Promise<OrderFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("orders");
  const ctx = await getActionContext("orders.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const seesPrices = can(user.role, "orders.viewPrices");
  const today = todayIST();

  // What is being saved
  const { id, stamp, customerId, lines: json } = readForm(formData, ["id", "stamp", "customerId", "lines"]);
  const newId = id ? undefined : onceId(user, formData);
  const savedBefore = async () => {
    const order = newId ? await db.order.findUnique({ where: { id: newId }, select: { id: true, number: true } }) : null;
    return order && savedAlready(order.number, { id: order.id });
  };
  const before = await savedBefore();
  if (before) return before;
  const target = id ? await getOrder(db, id) : null;
  if (id && !target) return errorState(t("problems.notFound"));
  if (target?.customer.deletedAt) return errorState(t("problems.customerDeleted"));
  if (target && !isOpen(target.status)) return errorState(t("cantEdit"));
  if (target && target.updatedAt.toISOString() !== stamp) return errorState(t("problems.changedMeanwhile"));
  const saved = target && (await orderPrices(db, target.id));

  const raw = readForm(formData, [...ORDER_FIELDS, ...NEW_CUSTOMER_FIELDS, "customerId"]);
  const parsed = orderSchema(today, target?.orderDate).safeParse(raw);
  const typed = parseLines(json);
  if (!typed) return errorState(te("generic"), { values: raw });

  // Whom it is for
  const fixed = target && saved && customerIsFixed({ ...target, hasReceipts: hasReceipts(saved), billed: isBilled(target) });
  const wantedId = fixed ? target.customerId : customerId;
  const party =
    wantedId || can(user.role, "customers.create")
      ? await checkCustomer(db, wantedId, raw)
      : { known: null, added: null, errors: { customerId: te("required") } };

  // The lines. Whoever sees no prices doesn't decide on them either.
  let values = typed;
  let toCheck = false;
  if (!seesPrices) {
    const [list, last] = await Promise.all([
      db.item.findMany({ where: { id: { in: [...new Set(typed.map((line) => line.itemId))] } }, select: docItemSelect }),
      party.known ? lastRates(db, party.known.id) : {},
    ]);
    ({ values, toCheck } = putInRates(typed, saved?.items ?? [], new Map(list.map((item) => [item.id, item])), last));
  }
  const already = new Set(target?.items.map((line) => line.itemId));
  const checked = await checkDocumentLines(db, values, already);
  const { lines, items } = checked;

  // What is billed of a line stays on the order.
  const tu = await getTranslations("units");
  const kept = savedLines(typed, target?.items ?? []);
  const billed = lines.length === typed.length
    ? billedProblems(kept, lines.map((line) => line.qty), target?.items ?? [])
    : { missing: [], tooLow: [] }; // a quantity can't be read; that is said first
  const billedErrors = Object.fromEntries([
    ...billed.missing.slice(0, 1).map((line) => ["lines", t("problems.billedItem", { name: line.name })]),
    ...billed.tooLow.map(({ line, index }) => [
      lineErrorKey(typed[index].key, "qty"),
      t("problems.billedQty", { qty: `${formatQty(line.invoicedQty)} ${tu(line.unit)}` }),
    ]),
  ]);

  const fieldErrors = {
    ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
    ...billedErrors,
    ...(seesPrices ? checked.errors : aboutQuantity(checked.errors, te("qtyTooLarge"))),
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
  if (!result) {
    const lineError = seesPrices ? te("amountTooLarge") : te("qtyTooLarge");
    return errorState(te("formHasErrors"), { fieldErrors: { lines: lineError }, values: raw });
  }
  const { rows, totals } = result;
  // Saving is confirming, for someone who sees the rates.
  const ratesToCheck = !seesPrices && (toCheck || (saved?.ratesToCheck ?? false));

  const after = rows.map((row) => lineText(row, tu(row.unit)));
  const earlier = (saved?.items ?? []).map((line) => lineText(line, tu(line.unit)));
  // A rate counts as "last rate" once someone who sees it gave it: the lines whose rate changed, or all
  // of them when they were unchecked until now.
  const changedLines = lineChanges(earlier, after);
  const given =
    !seesPrices
      ? []
      : !saved || saved.ratesToCheck
        ? rows
        : rows.filter((row) => !saved.items.some((line) => line.itemId === row.itemId && rateSummary(line) === rateSummary(row)));

  let done: { id: string; number: string };
  try {
    done = await db.$transaction(async (tx) => {
      const customer = known ?? (await addCustomer(tx, ctx, added!));
      const last = { companyId: user.companyId, customerId: customer.id, type: "order" as const, date: data.orderDate, lines: given };

      if (!target || !saved) {
        const number = await takeNextNumber(tx, user.companyId, "ORDER", company.orderPrefix, data.orderDate);
        const order = await tx.order.create({
          data: { id: newId, companyId: user.companyId, number, customerId: customer.id, createdById: user.id, ratesToCheck, ...data, ...totals },
          select: { id: true, number: true },
        });
        await tx.orderItem.createMany({ data: rows.map((row) => ({ ...row, orderId: order.id })) });
        await rememberRates(tx, { ...last, number });
        await logActivity(tx, {
          ...person(ctx),
          entityType: "order",
          entityId: order.id,
          entityLabel: orderLabel({ number, customer }),
          action: "create",
          changes: {
            ...diffFields({ deliveryDate: null as Date | null }, data, ["deliveryDate"]),
            grandTotal: [null, totals.grandTotal],
            ...changedLines,
          },
        });
        return order;
      }

      // Still as the person saw it? Otherwise a colleague saved, moved or cancelled it meanwhile.
      const { count } = await tx.order.updateMany({
        where: { id: target.id, status: target.status, updatedAt: target.updatedAt },
        data: { customerId: customer.id, ratesToCheck, ...data, ...totals },
      });
      if (count === 0) throw new Outdated();
      const moved = customer.id !== target.customerId;
      // An advance may have come in while the form was open; it belongs to the customer it came from.
      if (moved && hasReceipts(await orderPrices(tx, target.id))) throw new Outdated();
      // A line that was there stays the same one: invoices point to it.
      const stay = kept.flatMap((line) => (line ? [line.id] : []));
      await tx.orderItem.deleteMany({ where: { orderId: target.id, id: { notIn: stay } } });
      for (const [index, line] of kept.entries()) {
        if (line) await tx.orderItem.update({ where: { id: line.id }, data: rows[index] });
      }
      await tx.orderItem.createMany({ data: rows.filter((_, index) => !kept[index]).map((row) => ({ ...row, orderId: target.id })) });
      await rememberRates(tx, { ...last, number: target.number });

      const changes: Changes = {
        ...(moved ? { customer: [target.customer.name, customer.name] } : {}),
        ...diffFields(
          { ...target, grandTotal: saved.grandTotal.toFixed(2) },
          { ...data, grandTotal: totals.grandTotal },
          ["orderDate", "deliveryDate", "buyerPoNumber", "notes", "grandTotal"],
        ),
        ...changedLines,
      };
      if (Object.keys(changes).length > 0) {
        await logActivity(tx, {
          ...person(ctx),
          entityType: "order",
          entityId: target.id,
          entityLabel: orderLabel({ number: target.number, customer }),
          action: "update",
          changes,
        });
      }
      if (saved.ratesToCheck && !ratesToCheck) await logRatesChecked(tx, ctx, { ...target, customer });
      return target;
    });
  } catch (error) {
    const meanwhile = isTaken(error) ? await savedBefore() : null;
    if (meanwhile) return meanwhile;
    if (!(error instanceof Outdated)) throw error;
    return errorState(t("problems.changedMeanwhile"), { values: raw });
  }

  refresh();
  return { status: "success", message: t("saved", { number: done.number }), data: { id: done.id } };
}

/** An amount that is too large shows at the quantity, for someone who can't see the amount. */
function aboutQuantity(errors: Record<string, string>, message: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([field, text]) => {
      const hidden = /^(lines\..+)\.(rate|discountValue|discountType|gstRate)$/.exec(field);
      return hidden ? [`${hidden[1]}.qty`, message] : [field, text];
    }),
  );
}

type Named = { id: string; number: string; customer: { name: string } };

const logRatesChecked = (tx: ScopedTx, ctx: AppContext, order: Named) =>
  logActivity(tx, {
    ...person(ctx),
    entityType: "order",
    entityId: order.id,
    entityLabel: orderLabel(order),
    action: "rates_checked",
  });

// ── From a quotation ──

export async function makeOrderAction(_previous: OrderFormState, formData: FormData): Promise<OrderFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("orders");
  const tq = await getTranslations("quotations");
  const ctx = await getActionContext("orders.convertQuote");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const today = todayIST();

  const raw = readForm(formData, FROM_QUOTE_FIELDS);
  const parsed = fromQuoteSchema(today).safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { data } = parsed;
  const { quotationId, revision } = readForm(formData, ["quotationId", "revision"]);
  const quotation = await getQuotation(db, quotationId);
  if (!quotation) return errorState(tq("problems.notFound"));
  if (quotation.customer.deletedAt) return errorState(tq("problems.customerDeleted"));
  const live = liveOrder(quotation.orders);
  if (live) {
    refresh(); // the screen then shows the order
    return errorState(t("problems.hasOrder", { number: live.number }), { values: raw });
  }
  if (quotation.currentRevision !== Number(revision) || !quotationCanMove(quotation, "ORDER")) {
    refresh();
    return errorState(tq("problems.changedMeanwhile"), { values: raw });
  }

  // The version the buyer has, to the paisa. Only the tax is worked out again when it is another one now.
  const version = currentVersion(quotation);
  const company = await docCompany(db, user.companyId);
  const tax = docTax(quotation.customer, company);
  const sameTax = taxIsCurrent(version, tax);
  const again = sameTax ? null : documentRows(user.companyId, version.items.map(asLine), byItem(version.items), tax);
  if (!sameTax && !again) return errorState(te("amountTooLarge"), { values: raw });
  const totals = again?.totals ?? {
    taxType: tax.taxType,
    placeOfSupply: tax.placeOfSupply,
    ...money({
      subTotal: version.subTotal,
      discountTotal: version.discountTotal,
      taxableTotal: version.taxableTotal,
      cgstTotal: version.cgstTotal,
      sgstTotal: version.sgstTotal,
      igstTotal: version.igstTotal,
      roundOff: version.roundOff,
      grandTotal: version.grandTotal,
    }),
  };
  const rows =
    again?.rows ??
    version.items.map((line) => ({
      companyId: user.companyId,
      itemId: line.itemId,
      sortOrder: line.sortOrder,
      name: line.name,
      description: line.description,
      hsnCode: line.hsnCode,
      unit: line.unit,
      qty: line.qty,
      rate: line.rate,
      discountType: line.discountType,
      discountValue: line.discountValue,
      discountAmount: line.discountAmount,
      taxableAmount: line.taxableAmount,
      gstRate: line.gstRate,
      cgstAmount: line.cgstAmount,
      sgstAmount: line.sgstAmount,
      igstAmount: line.igstAmount,
      lineTotal: line.lineTotal,
    }));
  const tu = await getTranslations("units");

  const made = await db.$transaction(async (tx) => {
    const won = await winForOrder(tx, person(ctx), quotation);
    if (!won) return null;
    const number = await takeNextNumber(tx, user.companyId, "ORDER", company.orderPrefix, today);
    const order = await tx.order.create({
      data: {
        companyId: user.companyId,
        number,
        customerId: quotation.customerId,
        quotationId: quotation.id,
        createdById: user.id,
        orderDate: today,
        ...data,
        ...totals,
      },
      select: { id: true, number: true },
    });
    await tx.orderItem.createMany({ data: rows.map((row) => ({ ...row, orderId: order.id })) });
    await logActivity(tx, {
      ...person(ctx),
      entityType: "order",
      entityId: order.id,
      entityLabel: orderLabel({ number, customer: quotation.customer }),
      action: "create",
      changes: {
        quotation: [null, quotation.number],
        ...diffFields({ deliveryDate: null as Date | null }, data, ["deliveryDate"]),
        grandTotal: [null, totals.grandTotal],
        ...lineChanges([], version.items.map((line) => lineText(line, tu(line.unit)))),
      },
    });
    return { ...order, ...won };
  });

  refresh();
  if (!made) return errorState(tq("problems.changedMeanwhile"), { values: raw });
  const tf = await getTranslations("followUps");
  const ten = await getTranslations("enquiries");
  return {
    status: "success",
    message: [
      t("made", { number: made.number }),
      ...(sameTax ? [] : [t("taxChanged")]),
      ...(made.enquiry ? [tq("enquiryToo", { status: ten(`statuses.${made.enquiry}`) })] : []),
      ...(made.closed > 0 ? [tf("enquiryClosed", { count: made.closed })] : []),
    ].join(" · "),
    data: { id: made.id },
  };
}

type PricedItem = OrderPrices["items"][number];
type QuotedItem = Pick<
  PricedItem,
  "itemId" | "name" | "description" | "hsnCode" | "unit" | "qty" | "rate" | "discountType" | "discountValue" | "gstRate"
>;

const asLine = (line: QuotedItem) => ({
  itemId: line.itemId,
  description: line.description,
  qty: line.qty,
  rate: line.rate,
  discountType: line.discountType,
  discountValue: line.discountValue,
  gstRate: line.gstRate.toString(),
});

/** Name, HSN and unit as they stood on the quotation, not as the Items list has them now. */
const byItem = (lines: QuotedItem[]) =>
  new Map(lines.map(({ itemId, name, hsnCode, unit }) => [itemId, { id: itemId, name, hsnCode, unit }]));

// ── The steps, checking the rates, cancel, open again ──

/** The order an action is about, or what to answer instead. */
async function find(ctx: AppContext, id: unknown) {
  const t = await getTranslations("orders");
  const order = await getOrder(ctx.db, String(id));
  if (!order) return { problem: errorState<undefined>(t("problems.notFound")) };
  if (order.customer.deletedAt) return { problem: errorState<undefined>(t("problems.customerDeleted")) };
  return { order };
}

const outdated = async (): Promise<FormState> => {
  refresh(); // the screen then shows what the other person did
  return errorState((await getTranslations("orders"))("problems.changedMeanwhile"));
};

/** `from` is the step the person saw. */
export async function moveOrderAction(step: { id: string; from: string; to: string }): Promise<FormState> {
  const ctx = await getActionContext("orders.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const { order, problem } = await find(ctx, step.id);
  if (problem) return problem;
  const from = order.status;
  const to = step.to;
  if (from !== step.from || !canMove(from, to)) return outdated();

  const done = await ctx.db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: order.id, status: from }, data: { status: to } });
    if (count === 0) return false;
    await logStatus(tx, ctx, order, { status: [from, to] });
    return true;
  });
  return done ? statusMessage(order.number, to) : outdated();
}

const logStatus = (tx: ScopedTx, ctx: AppContext, order: Named, changes: Changes) =>
  logActivity(tx, {
    ...person(ctx),
    entityType: "order",
    entityId: order.id,
    entityLabel: orderLabel(order),
    action: "status",
    changes,
  });

async function statusMessage(number: string, status: OrderStep | "CANCELLED"): Promise<FormState> {
  const t = await getTranslations("orders");
  refresh();
  return { status: "success", message: t("statusChanged", { number, status: t(`states.${status}`) }) };
}

/** The owner has looked at the rates of an order the Supervisor wrote, and they are right. */
export async function checkRatesAction(input: { id: string; stamp: string }): Promise<FormState> {
  const ctx = await getActionContext("orders.checkRates");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const { order, problem } = await find(ctx, input.id);
  if (problem) return problem;
  if (order.updatedAt.toISOString() !== input.stamp) return outdated();
  const prices = await orderPrices(ctx.db, order.id);

  const done = await ctx.db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: order.id, ratesToCheck: true, status: { not: "CANCELLED" }, updatedAt: order.updatedAt },
      data: { ratesToCheck: false },
    });
    if (count === 0) return false;
    await rememberRates(tx, {
      companyId: ctx.user.companyId,
      customerId: order.customerId,
      type: "order",
      number: order.number,
      date: order.orderDate,
      lines: prices.items,
    });
    await logRatesChecked(tx, ctx, order);
    return true;
  });
  if (!done) return outdated();
  refresh();
  return { status: "success", message: (await getTranslations("orders"))("ratesChecked", { number: order.number }) };
}

export async function cancelOrderAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const ctx = await getActionContext("orders.cancel");
  if (!ctx) return errorState(te("noPermission"));
  const raw = readForm(formData, ["reason"]);
  const parsed = cancelSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { id, from } = readForm(formData, ["id", "from"]);
  const { order, problem } = await find(ctx, id);
  if (problem) return { ...problem, values: raw };
  if (order.status !== from || !isStep(from)) return { ...(await outdated()), values: raw };

  const { reason } = parsed.data;
  const done = await ctx.db.$transaction(async (tx) => {
    // An invoice that is being made meanwhile waits here, and then sees that the order is cancelled.
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${order.id} AND companyId = ${ctx.user.companyId} FOR UPDATE`;
    const invoices = await liveInvoices(tx, order.id);
    if (invoices.length > 0) return invoices.map(({ number }) => number).join(", ");
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: from },
      data: { status: "CANCELLED", cancelReason: reason },
    });
    if (count === 0) return false;
    await logStatus(tx, ctx, order, { status: [from, "CANCELLED"], cancelReason: [null, reason] });
    return true;
  });
  if (typeof done === "string") {
    refresh();
    return errorState((await getTranslations("orders"))("problems.hasInvoices", { numbers: done }), { values: raw });
  }
  return done ? statusMessage(order.number, "CANCELLED") : { ...(await outdated()), values: raw };
}

/** A cancelled order goes back to the step it was at. */
export async function reopenOrderAction(id: string): Promise<FormState> {
  const t = await getTranslations("orders");
  const ctx = await getActionContext("orders.cancel");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const { order, problem } = await find(ctx, id);
  if (problem) return problem;
  if (order.status !== "CANCELLED") return outdated();

  const result = await ctx.db.$transaction(async (tx) => {
    if (order.quotationId && !(await quotationIsFree(tx, order.quotationId, order.id))) return "quotation" as const;
    const before = await stepBefore(tx, order.id);
    const to: OrderStep = typeof before === "string" && isStep(before) ? before : "CONFIRMED";
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: "CANCELLED" },
      data: { status: to, cancelReason: null },
    });
    if (count === 0) return null;
    await logStatus(tx, ctx, order, { status: ["CANCELLED", to], cancelReason: [order.cancelReason, null] });
    return { to };
  });
  if (result === "quotation") return errorState(t("problems.quotationTaken", { number: order.quotation?.number ?? "" }));
  return result ? statusMessage(order.number, result.to) : outdated();
}
