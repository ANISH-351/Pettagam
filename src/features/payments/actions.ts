"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { docCompany } from "@/features/documents/queries";
import { person } from "@/features/documents/save";
import { formatDate, toISODate, todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { D, formatMoney, type Dec } from "@/lib/money";
import { can } from "@/lib/permissions";
import { logActivity, type Changes } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { takeNextNumber } from "@/server/numbering";
import { advanceOf, counts } from "./advance";
import { shareProblem, type ShareProblem } from "./allocate";
import { doubtKey, doubtsAbout, type Doubt } from "./doubts";
import { receiptLabel } from "./label";
import { billsForPayment, customerBills, getPayment, type CustomerBills } from "./queries";
import { ADVANCE_FIELDS, advanceSchema, cancelReceiptSchema, PAYMENT_FIELDS, paymentSchema, readBills } from "./schemas";
import { moneyTransaction, payOpenInvoices, setBills, takeOffInvoices, spendHeldMoney } from "./settle";

const errorState = <D = undefined>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

/** Money received for an order before there is a bill: a receipt of its own, linked to the order. */
export async function recordAdvanceAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("payments");
  const to = await getTranslations("orders");
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const raw = readForm(formData, ADVANCE_FIELDS);
  const parsed = advanceSchema(todayIST()).safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { amount, paymentDate, ...rest } = parsed.data;
  const { orderId } = readForm(formData, ["orderId"]);
  const company = await docCompany(db, user.companyId);

  const result = await moneyTransaction(ctx, async (tx) => {
    // The order is locked while its open amount is looked at: two receipts at the same moment can't
    // both take the same rest. Reading comes after the lock, or it would show an older state.
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} AND companyId = ${user.companyId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        number: true,
        status: true,
        grandTotal: true,
        customer: { select: { id: true, name: true, deletedAt: true } },
        advances: { select: { amount: true, status: true } },
      },
    });
    if (!order) return { problem: "notFound" as const };
    if (order.customer.deletedAt) return { problem: "customerDeleted" as const };
    if (order.status === "CANCELLED") return { problem: "cancelled" as const };
    const { left } = advanceOf(order.grandTotal, order.advances);
    if (amount.greaterThan(left)) return { left: left.toFixed(2) };

    const number = await takeNextNumber(tx, user.companyId, "RECEIPT", company.receiptPrefix, paymentDate);
    const payment = await tx.payment.create({
      data: {
        companyId: user.companyId,
        number,
        customerId: order.customer.id,
        orderId: order.id,
        paymentDate,
        clearedOn: paymentDate,
        amount: amount.toFixed(2),
        unallocated: amount.toFixed(2), // until an invoice takes it (settle.ts)
        status: "CLEARED",
        createdById: user.id,
        ...rest,
      },
      select: { id: true },
    });
    await logActivity(tx, {
      ...person(ctx),
      entityType: "payment",
      entityId: payment.id,
      entityLabel: receiptLabel(number, order.customer),
      action: "create",
      changes: {
        order: [null, order.number],
        amount: [null, amount.toFixed(2)],
        paymentDate: [null, toISODate(paymentDate)],
        mode: [null, rest.mode],
        ...(rest.reference ? { reference: [null, rest.reference] } : {}),
        ...(rest.note ? { notes: [null, rest.note] } : {}),
      },
    });
    const paid = await payOpenInvoices(tx, person(ctx), { id: payment.id, number, orderId: order.id, amount });
    return { number, paid };
  });

  if (result.number !== undefined) {
    refresh();
    const message = t("recorded", { number: result.number, amount: formatMoney(amount) });
    return {
      status: "success",
      message: result.paid.length > 0 ? `${message} · ${t("wentTo", { invoices: result.paid.join(", ") })}` : message,
    };
  }
  if (result.problem !== undefined) {
    refresh();
    return errorState(to(`problems.${result.problem}`), { values: raw });
  }
  return errorState(te("formHasErrors"), {
    fieldErrors: { amount: te("moreThanLeft", { amount: formatMoney(result.left) }) },
    values: raw,
  });
}

// ── A payment (plans/09-payments.md) ──

/** The open bills of a customer, and the money we hold for them: for the form, once they are picked. */
export async function customerBillsAction(customerId: string): Promise<CustomerBills | null> {
  const ctx = await getActionContext("payments.manage");
  return ctx && customerBills(ctx.db, String(customerId), todayIST());
}

export type PaymentFormData = {
  /** The saved receipt. */
  id?: string;
  /** Already entered? Much cash? The person can save all the same: `key` then comes back as `confirmed`. */
  doubts?: { key: string; text: string }[];
};

/**
 * The form makes up a key when it is opened. The receipt's id follows from it, so a double tap, or the same
 * form sent again over a bad connection, finds the receipt that is there already.
 */
const receiptId = ({ companyId, id }: { companyId: string; id: string }, once: string) =>
  `r${createHash("sha256").update(`${companyId}:${id}:${once}`).digest("hex").slice(0, 24)}`;

const moneyChanges = (values: Record<string, Dec>): Changes =>
  Object.fromEntries(Object.entries(values).flatMap(([field, amount]) => (amount.isZero() ? [] : [[field, [null, amount.toFixed(2)]]])));

/** Money that came in, and the bills it pays. What no bill takes stays with the customer as an advance. */
export async function recordPaymentAction(
  _previous: FormState<PaymentFormData>,
  formData: FormData,
): Promise<FormState<PaymentFormData>> {
  const te = await getTranslations("errors");
  const t = await getTranslations("payments");
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const raw = readForm(formData, PAYMENT_FIELDS);
  const { customerId, bills: json, once, again } = readForm(formData, ["customerId", "bills", "once", "again"]);
  const parsed = paymentSchema(todayIST(), { freeDiscount: can(user.role, "payments.freeDiscount") }).safeParse(raw);
  const fieldErrors = {
    ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
    ...(customerId ? {} : { customerId: te("required") }),
  };
  if (!parsed.success || !customerId) return errorState(te("formHasErrors"), { fieldErrors, values: raw });
  const { amount, tdsAmount, discountAmount, paymentDate, ...rest } = parsed.data;
  const shares = readBills(json);
  if (!shares || !/^[\w-]{16,64}$/.test(once)) return errorState(te("generic"), { values: raw });
  const confirmed = formData.getAll("confirmed").map(String);

  const company = await docCompany(db, user.companyId);
  const id = receiptId(user, once);

  type Result =
    | { saved: string; paid: string[]; advance: Dec }
    | { problem: "customerDeleted" | "billsChanged" | "deductionWithoutBill" }
    | { doubts: Doubt[] };
  const result = await moneyTransaction(ctx, async (tx): Promise<Result> => {
    const there = await tx.payment.findUnique({ where: { id }, select: { number: true, unallocated: true } });
    if (there) return { saved: there.number, paid: [], advance: new D(0) };

    const customer = await tx.customer.findUnique({ where: { id: customerId }, select: { id: true, name: true, deletedAt: true } });
    if (!customer || customer.deletedAt) return { problem: "customerDeleted" };
    // Only bills of this customer that are still open; somebody else's id simply isn't found.
    const bills = await tx.invoice.findMany({
      where: { id: { in: [...shares.keys()] }, customerId, status: "ISSUED" },
      select: { id: true, number: true, balanceDue: true },
    });
    const problem = shareProblem(
      { amount, tds: tdsAmount, discount: discountAmount },
      shares,
      bills.map((bill) => ({ id: bill.id, left: bill.balanceDue })),
    );
    if (problem) return { problem: problem === "deductionWithoutBill" ? problem : "billsChanged" };

    const payment = { customerId, amount, paymentDate, mode: rest.mode, reference: rest.reference };
    const doubts = (await doubtsAbout(tx, payment, shares)).filter((doubt) => !confirmed.includes(doubtKey(doubt)));
    if (doubts.length > 0) return { doubts };

    const replaced = again
      ? await tx.payment.findUnique({ where: { id: again, customerId, status: "CANCELLED" }, select: { number: true } })
      : null;
    const number = await takeNextNumber(tx, user.companyId, "RECEIPT", company.receiptPrefix, paymentDate);
    await tx.payment.create({
      data: {
        id,
        companyId: user.companyId,
        number,
        customerId,
        paymentDate,
        clearedOn: paymentDate,
        amount: amount.toFixed(2),
        tdsAmount: tdsAmount.toFixed(2),
        discountAmount: discountAmount.toFixed(2),
        // Everything there is to put on bills; setBills() takes off what they get. TDS and discount are
        // on bills completely (shareProblem), so what stays here is money.
        unallocated: amount.plus(tdsAmount).plus(discountAmount).toFixed(2),
        status: "CLEARED",
        createdById: user.id,
        ...rest,
      },
    });
    const paid = await setBills(tx, person(ctx), { id, number }, shares);
    await logActivity(tx, {
      ...person(ctx),
      entityType: "payment",
      entityId: id,
      entityLabel: receiptLabel(number, customer),
      action: "create",
      changes: {
        amount: [null, amount.toFixed(2)],
        ...moneyChanges({ tdsAmount, discountAmount }),
        paymentDate: [null, toISODate(paymentDate)],
        mode: [null, rest.mode],
        ...(rest.reference ? { reference: [null, rest.reference] } : {}),
        ...(rest.note ? { notes: [null, rest.note] } : {}),
        ...paid,
        ...(replaced ? { insteadOf: [null, replaced.number] } : {}),
      },
    });
    const used = [...shares.values()].reduce((sum, share) => sum.plus(share), new D(0));
    return {
      saved: number,
      paid: bills.filter((bill) => shares.get(bill.id)?.equals(bill.balanceDue.toFixed(2))).map((bill) => bill.number),
      advance: amount.plus(tdsAmount).plus(discountAmount).minus(used),
    };
  });

  if ("doubts" in result) {
    return errorState(t("doubts.title"), { values: raw, data: { doubts: await doubtTexts(result.doubts, rest.reference) } });
  }
  refresh();
  if ("problem" in result) return errorState(t(`problems.${result.problem}`), { values: raw });
  return {
    status: "success",
    message: [
      t("recorded", { number: result.saved, amount: formatMoney(amount) }),
      ...(result.paid.length > 0 ? [t("closed", { bills: result.paid.join(", ") })] : []),
      ...(result.advance.isZero() ? [] : [t("staysAdvance", { amount: formatMoney(result.advance) })]),
    ].join(" · "),
    data: { id },
  };
}

async function doubtTexts(doubts: Doubt[], reference: string | null) {
  const t = await getTranslations("payments.doubts");
  return doubts.map((doubt) => {
    const amount = formatMoney(doubt.amount);
    const text =
      doubt.kind === "cashDay"
        ? t("cashDay", { amount })
        : doubt.kind === "cashBill"
          ? t("cashBill", { amount, bill: doubt.bill ?? "" })
          : t(doubt.kind, {
              number: "number" in doubt ? doubt.number : "",
              name: "name" in doubt ? doubt.name : "",
              date: "date" in doubt ? formatDate(doubt.date) : "",
              amount,
              reference: reference ?? "",
            });
    return { key: doubtKey(doubt), text };
  });
}

/** Which bills a receipt pays: the one thing about it that can be changed (default 8). `stamp` is what the person saw. */
export async function chooseBillsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("payments");
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { id, stamp, bills: json } = readForm(formData, ["id", "stamp", "bills"]);
  const shares = readBills(json);
  if (!shares) return errorState(te("generic"));

  const result = await moneyTransaction(ctx, async (tx): Promise<{ number: string } | { problem: ShareProblem | "changedMeanwhile" | "notFound" }> => {
    const payment = await getPayment(tx, id);
    if (!payment) return { problem: "notFound" };
    if (payment.status !== "CLEARED" || payment.updatedAt.toISOString() !== stamp) return { problem: "changedMeanwhile" };
    const bills = await billsForPayment(tx, payment);
    const problem = shareProblem(
      { amount: payment.amount, tds: payment.tdsAmount, discount: payment.discountAmount },
      shares,
      bills.map((bill) => ({ id: bill.id, left: bill.own.plus(bill.balanceDue.toFixed(2)) })),
    );
    if (problem) return { problem };
    const changes = await setBills(tx, person(ctx), payment, shares);
    if (Object.keys(changes).length > 0) {
      await logActivity(tx, {
        ...person(ctx),
        entityType: "payment",
        entityId: payment.id,
        entityLabel: receiptLabel(payment.number, payment.customer),
        action: "update",
        changes,
      });
    }
    return { number: payment.number };
  });

  refresh();
  if ("number" in result) return { status: "success", message: t("billsSaved", { number: result.number }) };
  const { problem } = result;
  if (problem === "notFound" || problem === "changedMeanwhile") return errorState(t(problem));
  return errorState(t(`problems.${problem === "deductionWithoutBill" ? problem : "billsChanged"}`));
}

/** "Use it on bills": all free money of a customer goes on their open bills, the oldest first (default 9). */
export async function spendAdvanceAction(customerId: string): Promise<FormState> {
  const t = await getTranslations("payments");
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const customer = await ctx.db.customer.findUnique({ where: { id: String(customerId) }, select: { id: true, name: true } });
  if (!customer) return errorState((await getTranslations("customers"))("notFound"));
  const used = await moneyTransaction(ctx, async (tx) => {
    const done = await spendHeldMoney(tx, person(ctx), customer.id);
    for (const { payment, changes } of done) {
      await logActivity(tx, {
        ...person(ctx),
        entityType: "payment",
        entityId: payment.id,
        entityLabel: receiptLabel(payment.number, customer),
        action: "update",
        changes,
      });
    }
    return done;
  });
  refresh();
  const bills = [...new Set(used.flatMap(({ changes }) => Object.keys(changes).map((field) => field.replace(/^bill:/, ""))))];
  return bills.length > 0
    ? { status: "success", message: t("advanceUsed", { bills: bills.join(", ") }) }
    : errorState(t("nothingToUse"));
}

/** A receipt is never changed or deleted, only cancelled with a reason. It then no longer counts. */
export async function cancelReceiptAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("payments");
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return errorState(te("noPermission"));
  const raw = readForm(formData, ["reason"]);
  const parsed = cancelReceiptSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { id } = readForm(formData, ["id"]);
  const receipt = await ctx.db.payment.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      status: true,
      customer: { select: { name: true } },
    },
  });
  if (!receipt) return errorState(t("notFound"), { values: raw });

  const { reason } = parsed.data;
  const opened =
    counts(receipt) &&
    (await moneyTransaction(ctx, async (tx) => {
      const { count } = await tx.payment.updateMany({
        where: { id: receipt.id, status: receipt.status },
        data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason, unallocated: "0" },
      });
      if (count === 0) return false;
      const { invoices, ids } = await takeOffInvoices(tx, person(ctx), receipt);
      await logActivity(tx, {
        ...person(ctx),
        entityType: "payment",
        entityId: receipt.id,
        entityLabel: receiptLabel(receipt.number, receipt.customer),
        action: "status",
        changes: { status: [receipt.status, "CANCELLED"], cancelReason: [null, reason] },
        meta: { bills: ids }, // "Record again" starts with them
      });
      return invoices;
    }));
  refresh();
  if (!opened) return errorState(t("changedMeanwhile"), { values: raw });
  const message = t("cancelled", { number: receipt.number });
  return {
    status: "success",
    message: opened.length > 0 ? `${message} · ${t("openAgain", { invoices: opened.join(", ") })}` : message,
  };
}
