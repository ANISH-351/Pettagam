"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { person } from "@/features/documents/save";
import { closeAfterBounce, planAfterBounce, reopenAfterBounce } from "@/features/follow-ups/with-cheque";
import { receiptLabel } from "@/features/payments/label";
import { billsOf, moneyTransaction, putBack, takeOffInvoices } from "@/features/payments/settle";
import { toISODate, todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { formatMoney } from "@/lib/money";
import { logActivity, type Changes } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedErrors, translatedFieldErrors } from "@/server/form-errors";
import type { ScopedTx } from "@/server/tenant";
import { BACK_ACTION, readPast, STEP_ACTION, stepMeta, type Standing } from "./history";
import { bounceSchema, stepSchema } from "./schemas";
import { AFTER, CHEQUE_STEPS, nextSteps, stepDayProblem } from "./steps";

// The steps of a cheque (plans/10-cheques.md, defaults 8 to 16). The cheque and its receipt change together, under
// the lock of moneyTransaction(): a bounce opens bills again, and a cheque deposited once more closes them.

const errorState = (message: string, extra?: Partial<FormState>): FormState => ({ status: "error", message, ...extra });

const chequeSelect = {
  id: true,
  number: true,
  status: true,
  customerId: true,
  paymentDate: true,
  amount: true,
  tdsAmount: true,
  discountAmount: true,
  createdById: true,
  customer: { select: { id: true, name: true } },
  cheque: {
    select: {
      id: true,
      chequeNumber: true,
      chequeDate: true,
      status: true,
      depositedOn: true,
      clearedOn: true,
      bouncedOn: true,
      bounceReason: true,
    },
  },
} as const;

/** The receipt with its cheque, read after the lock. Null when there is none, or it was cancelled. */
async function lockedCheque(tx: ScopedTx, id: string) {
  const payment = await tx.payment.findUnique({ where: { id }, select: chequeSelect });
  if (!payment?.cheque || payment.status === "CANCELLED") return null;
  return { payment, cheque: payment.cheque };
}

async function pastOf(tx: ScopedTx, paymentId: string) {
  return readPast(
    await tx.activityLog.findMany({
      where: { entityType: "payment", entityId: paymentId, action: { in: [STEP_ACTION, BACK_ACTION] } },
      select: { action: true, meta: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
  );
}

const standing = ({ status, depositedOn, clearedOn, bouncedOn, bounceReason }: Standing): Standing => ({
  status,
  depositedOn,
  clearedOn,
  bouncedOn,
  bounceReason,
});

const iso = (day: Date | null) => day && toISODate(day);

/** What people read in the history: the step, its day and the reason. */
function readable(before: Standing, after: Standing): Changes {
  const changes: Changes = { cheque: [before.status, after.status] };
  for (const field of ["depositedOn", "clearedOn", "bouncedOn"] as const) {
    if (iso(before[field]) !== iso(after[field])) changes[field] = [iso(before[field]), iso(after[field])];
  }
  if (before.bounceReason !== after.bounceReason) changes.bounceReason = [before.bounceReason, after.bounceReason];
  return changes;
}

type Problem = "changedMeanwhile" | "needsNew" | "nothingToTakeBack";
type Done = {
  number: string;
  status: Standing["status"];
  /** Bills that are open again, or closed again. */
  bills: string[];
  opened: boolean;
  /** Who got the follow-up. */
  followUp: string | null;
};

const billsIn = (changes: Changes) => Object.keys(changes).map((field) => field.replace(/^bill:/, ""));

/** Deposit, clear, bounce, or deposit again. `from` is where the cheque stood on the person's screen. */
export async function chequeStepAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("cheques");
  const ctx = await getActionContext("cheques.manage");
  if (!ctx) return errorState(te("noPermission"));

  const raw = readForm(formData, ["date", "reason"]);
  const { id, from, step: wanted } = readForm(formData, ["id", "from", "step"]);
  const step = CHEQUE_STEPS.find((one) => one === wanted);
  if (!step) return errorState(te("generic"), { values: raw });
  const parsed = step === "bounce" ? bounceSchema.safeParse(raw) : stepSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { date } = parsed.data;
  const reason = "reason" in parsed.data ? (parsed.data.reason as string) : null;
  const today = todayIST();

  const result = await moneyTransaction(ctx, async (tx): Promise<Done | { problem: Problem } | { day: string }> => {
    const found = await lockedCheque(tx, id);
    if (!found) return { problem: "changedMeanwhile" };
    const { payment, cheque } = found;
    const who = { ...person(ctx), customer: payment.customer };
    const done = { number: cheque.chequeNumber, status: AFTER[step], bills: [], opened: false, followUp: null };
    if (cheque.status !== from || !nextSteps(cheque.status).includes(step)) {
      // A double tap: the first one did it.
      const day = { deposit: cheque.depositedOn, clear: cheque.clearedOn, bounce: cheque.bouncedOn }[step];
      return cheque.status === AFTER[step] && iso(day) === toISODate(date) ? done : { problem: "changedMeanwhile" };
    }
    const wrongDay = stepDayProblem(step, date, { ...cheque, receivedOn: payment.paymentDate }, today);
    if (wrongDay) return { day: wrongDay };

    const before = standing(cheque);
    const after: Standing = {
      ...before,
      status: AFTER[step],
      // A bounce stays on the cheque when it goes to the bank again; the next one takes its place.
      ...(step === "deposit" ? { depositedOn: date } : step === "clear" ? { clearedOn: date } : { bouncedOn: date, bounceReason: reason }),
    };
    const write = async (meta: Parameters<typeof stepMeta>[0], more: Changes = {}) => {
      await tx.cheque.update({ where: { id: cheque.id }, data: after });
      await logActivity(tx, {
        ...person(ctx),
        entityType: "payment",
        entityId: payment.id,
        entityLabel: receiptLabel(payment.number, payment.customer),
        action: STEP_ACTION,
        changes: { ...readable(before, after), ...more },
        meta: stepMeta({ before, ...meta }),
      });
    };

    if (step === "clear") {
      await tx.payment.update({ where: { id: payment.id }, data: { status: "CLEARED", clearedOn: date } });
      await write({});
      return done;
    }
    if (step === "bounce") {
      const bills = await billsOf(tx, payment.id);
      await tx.payment.update({ where: { id: payment.id }, data: { status: "BOUNCED", clearedOn: null, unallocated: "0" } });
      const { invoices, ids } = await takeOffInvoices(tx, person(ctx), payment);
      const followUp = await planAfterBounce(tx, who, {
        recordedById: payment.createdById,
        note: t("followUpNote", { number: cheque.chequeNumber, amount: formatMoney(payment.amount) }),
        dueDate: today,
        invoiceId: ids[0] ?? null,
      });
      await write({ bills, followUp: followUp.id });
      return { ...done, bills: invoices, opened: true, followUp: followUp.name };
    }
    if (before.status !== "BOUNCED") {
      await write({});
      return done;
    }
    const past = await pastOf(tx, payment.id);
    const paid = await putBack(tx, person(ctx), payment, past.bills);
    if (!paid) return { problem: "needsNew" };
    const planned = past.last?.followUp;
    const closed = planned ? await closeAfterBounce(tx, who, planned, t("followUpAgain")) : false;
    await write({ followUp: closed ? planned! : undefined }, paid);
    return { ...done, bills: billsIn(paid) };
  });

  if ("day" in result) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedErrors({ date: result.day }), values: raw });
  }
  refresh();
  if ("problem" in result) return errorState(t(`problems.${result.problem}`), { values: raw });
  return { status: "success", message: await doneText(result, t(`done.${step}`, { number: result.number })) };
}

/** Undoes the last step; name and time stay in the history (default 10). */
export async function takeBackChequeAction(id: string, from: string): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("cheques");
  const ctx = await getActionContext("cheques.manage");
  if (!ctx) return errorState(te("noPermission"));

  const result = await moneyTransaction(ctx, async (tx): Promise<Done | { problem: Problem }> => {
    const found = await lockedCheque(tx, String(id));
    if (!found || found.cheque.status !== from) return { problem: "changedMeanwhile" };
    const { payment, cheque } = found;
    const who = { ...person(ctx), customer: payment.customer };
    const now = standing(cheque);
    const { last, bills: remembered } = await pastOf(tx, payment.id);
    if (!last) return { problem: "nothingToTakeBack" };
    const { before, followUp } = last;

    let bills: string[] = [];
    let taken: Awaited<ReturnType<typeof billsOf>> | undefined;
    let more: Changes = {};
    if (now.status === "BOUNCED") {
      const paid = await putBack(tx, person(ctx), payment, remembered);
      if (!paid) return { problem: "needsNew" };
      more = paid;
      bills = billsIn(paid);
      if (followUp) await closeAfterBounce(tx, who, followUp, t("followUpTakenBack"));
    } else if (before.status === "BOUNCED") {
      // It was deposited again by mistake: its bills are open once more.
      taken = await billsOf(tx, payment.id);
      await tx.payment.update({ where: { id: payment.id }, data: { status: "BOUNCED", clearedOn: null, unallocated: "0" } });
      bills = (await takeOffInvoices(tx, person(ctx), payment)).invoices;
      if (followUp) await reopenAfterBounce(tx, who, followUp);
    } else if (now.status === "CLEARED") {
      await tx.payment.update({ where: { id: payment.id }, data: { status: "PENDING", clearedOn: null } });
    }
    await tx.cheque.update({ where: { id: cheque.id }, data: before });
    await logActivity(tx, {
      ...person(ctx),
      entityType: "payment",
      entityId: payment.id,
      entityLabel: receiptLabel(payment.number, payment.customer),
      action: BACK_ACTION,
      changes: { ...readable(now, before), ...more },
      meta: stepMeta({ bills: taken }),
    });
    return { number: cheque.chequeNumber, status: before.status, bills, opened: before.status === "BOUNCED", followUp: null };
  });

  refresh();
  if ("problem" in result) return errorState(t(`problems.${result.problem}`));
  const state = t(`states.${result.status}`);
  return { status: "success", message: await doneText(result, t("takenBack", { number: result.number, state })) };
}

async function doneText({ bills, opened, followUp }: Done, first: string): Promise<string> {
  const [t, tp] = await Promise.all([getTranslations("cheques"), getTranslations("payments")]);
  const numbers = bills.join(", ");
  return [
    first,
    ...(bills.length === 0 ? [] : [opened ? tp("openAgain", { invoices: numbers }) : t("onBillsAgain", { bills: numbers })]),
    ...(followUp ? [t("followUpFor", { name: followUp })] : []),
  ].join(" · ");
}
