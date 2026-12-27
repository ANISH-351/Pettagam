"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { LostReason, QuotationStatus } from "@/generated/prisma/enums";
import type { DuplicateMatch } from "@/features/customers/queries";
import { lineSummary, parseLines } from "@/features/documents/lines";
import { docCompany } from "@/features/documents/queries";
import {
  addCustomer,
  checkCustomer,
  checkDocumentLines,
  documentRows,
  lineChanges,
  person,
  sameCustomers,
} from "@/features/documents/save";
import { NEW_CUSTOMER_FIELDS } from "@/features/documents/schemas";
import { docTax } from "@/features/documents/tax";
import { linkEnquiry } from "@/features/enquiries/link";
import { closeWithQuotation, reopenWithQuotation } from "@/features/follow-ups/with-quotation";
import { liveOrder } from "@/features/orders/status";
import type { Prisma } from "@/generated/prisma/client";
import { languageOf } from "@/i18n/config";
import { todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { can } from "@/lib/permissions";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { takeNextNumber } from "@/server/numbering";
import { isTaken, onceId, savedAlready } from "@/server/once";
import { closeLinks } from "@/server/public-links";
import type { ScopedTx } from "@/server/tenant";
import { quoteLabel } from "./label";
import { currentVersion, getQuotation, type QuoteDetail, type QuoteVersion } from "./queries";
import { LOST_FIELDS, lostSchema, QUOTE_FIELDS, quoteSchema } from "./schemas";
import { sendQuotation } from "./send";
import { canMove, type QuotationMove } from "./status";
import { enquiryLost, enquiryReopened, enquiryWon } from "./with-enquiry";

export type QuoteFormData = {
  /** The saved quotation. */
  id?: string;
  /** "Save and send": its page opens the send panel. */
  send?: boolean;
  /** Customers with the same mobile or GSTIN as the new one: the form asks which it is. */
  duplicates?: DuplicateMatch[];
};
export type QuoteFormState = FormState<QuoteFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

// ── Save: a new quotation, a draft, or the next version of a sent one ──

/** Something changed between reading and saving; the whole transaction is taken back. */
class Outdated extends Error {
  constructor(readonly what: "quotation" | "enquiry") {
    super(what);
  }
}

export async function saveQuotationAction(_previous: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("quotations");
  const tc = await getTranslations("customers");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const today = todayIST();

  // What is being saved
  const { id, stamp, enquiryId, customerId, lines: json, intent } = readForm(formData, [
    "id",
    "stamp",
    "enquiryId",
    "customerId",
    "lines",
    "intent",
  ]);
  const newId = id ? undefined : onceId(user, formData);
  const savedBefore = async () => {
    const quotation = newId ? await db.quotation.findUnique({ where: { id: newId }, select: { id: true, number: true } }) : null;
    return quotation && savedAlready(quotation.number, { id: quotation.id, send: intent === "send" });
  };
  const before = await savedBefore();
  if (before) return before;
  const target = id ? await getQuotation(db, id) : null;
  if (id && !target) return errorState(t("problems.notFound"));
  if (target?.customer.deletedAt) return errorState(t("problems.customerDeleted"));
  const revising = target !== null && target.status === "SENT";
  if (target && !canMove(target, revising ? "REVISE" : "EDIT")) return errorState(t("closedCantEdit"));
  if (target && target.updatedAt.toISOString() !== stamp) return errorState(t("problems.changedMeanwhile"));
  const base = target && currentVersion(target);

  // The fields and the lines
  const raw = readForm(formData, [...QUOTE_FIELDS, ...NEW_CUSTOMER_FIELDS, "customerId"]);
  const parsed = quoteSchema(today, base?.quoteDate).safeParse(raw);
  const values = parseLines(json);
  if (!values) return errorState(te("generic"), { values: raw });
  const already = new Set(target?.versions.flatMap((version) => version.items.map((line) => line.itemId)));
  const { lines, items, errors: lineErrors } = await checkDocumentLines(db, values, already);

  // Whom it is for
  const enquiry = enquiryId && !target ? await db.enquiry.findUnique({
    where: { id: enquiryId, deletedAt: null },
    select: { id: true, name: true, customerId: true },
  }) : null;
  if (enquiryId && !target && !enquiry) return errorState((await getTranslations("enquiries"))("notFound"), { values: raw });
  // Once it was sent, or when it came from an enquiry, the customer stays.
  const fixedCustomerId = target && (target.sentAt || target.enquiryId) ? target.customerId : enquiry?.customerId;
  const wantedId = fixedCustomerId ?? customerId;
  if (!wantedId && !can(user.role, "customers.create")) return errorState(te("noPermission"));
  const party = await checkCustomer(db, wantedId, raw);

  const fieldErrors = {
    ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
    ...lineErrors,
    ...party.errors,
  };
  if (!parsed.success || Object.keys(fieldErrors).length > 0) {
    return errorState(te("formHasErrors"), { fieldErrors, values: raw });
  }
  const { known, added } = party;
  if (added && formData.get("confirmDuplicate") !== "1") {
    const duplicates = await sameCustomers(db, added);
    if (duplicates.length > 0) return errorState(tc("duplicateFound"), { values: raw, data: { duplicates } });
  }

  // The totals, always worked out here
  const company = await docCompany(db, user.companyId);
  const result = documentRows(user.companyId, lines, items, docTax(known ?? added, company));
  if (!result) {
    return errorState(te("formHasErrors"), { fieldErrors: { lines: te("amountTooLarge") }, values: raw });
  }
  const { rows, totals } = result;
  const { data } = parsed;
  const content = {
    quoteDate: data.quoteDate,
    validUntil: data.validUntil,
    notes: data.notes,
    terms: data.terms,
    ...totals,
  };
  const head = { quoteDate: data.quoteDate, validUntil: data.validUntil, grandTotal: content.grandTotal };

  const tu = await getTranslations("units");
  const lineTexts = lines.map((line, index) => ({
    itemId: line.itemId,
    name: rows[index].name,
    description: line.description,
    texts: { line: lineSummary(line, tu(rows[index].unit)) },
  }));

  let saved: { id: string; number: string };
  try {
    saved = await db.$transaction(async (tx) => {
      const customer = known ?? (await addCustomer(tx, ctx, added!));
      if (enquiry && !enquiry.customerId) {
        const linked = await linkEnquiry(tx, { ...person(ctx), enquiryId: enquiry.id, customer });
        if (!linked) throw new Outdated("enquiry"); // takes a new customer back too
      }

      if (!target || !base) {
        const number = await takeNextNumber(tx, user.companyId, "QUOTATION", company.quotationPrefix, data.quoteDate);
        const quotation = await tx.quotation.create({
          data: {
            id: newId,
            companyId: user.companyId,
            number,
            customerId: customer.id,
            enquiryId: enquiry?.id ?? null,
            createdById: user.id,
            ...head,
          },
          select: { id: true, number: true },
        });
        await addVersion(tx, ctx, quotation.id, { ...content, revision: 1, language: company.docLanguage }, rows);
        await logActivity(tx, {
          ...person(ctx),
          entityType: "quotation",
          entityId: quotation.id,
          entityLabel: quoteLabel({ number, customer }),
          action: "create",
          changes: { grandTotal: [null, content.grandTotal], ...lineChanges([], lineTexts) },
        });
        return quotation;
      }

      // Still as the person saw it? Otherwise a colleague saved, sent or closed it meanwhile.
      const { count } = await tx.quotation.updateMany({
        where: {
          id: target.id,
          status: target.status,
          currentRevision: target.currentRevision,
          updatedAt: target.updatedAt,
        },
        data: {
          ...head,
          customerId: customer.id,
          ...(revising ? { status: "DRAFT", currentRevision: target.currentRevision + 1 } : {}),
        },
      });
      if (count === 0) throw new Outdated("quotation");
      if (revising) {
        const revision = target.currentRevision + 1;
        await addVersion(tx, ctx, target.id, { ...content, revision, language: base.language }, rows);
      } else {
        await tx.quotationItem.deleteMany({ where: { versionId: base.id } });
        await tx.quotationVersion.update({ where: { id: base.id }, data: content });
        await tx.quotationItem.createMany({ data: rows.map((row) => ({ ...row, versionId: base.id })) });
        if (customer.id !== target.customerId) {
          // Follow-ups noted on the draft belong to the same customer as the draft.
          await tx.followUp.updateMany({ where: { quotationId: target.id }, data: { customerId: customer.id } });
        }
      }

      const before = base.items.map((line) => ({
        itemId: line.itemId,
        name: line.name,
        description: line.description,
        texts: { line: lineSummary(line, tu(line.unit)) },
      }));
      const changes: Changes = {
        ...(revising ? { version: [target.currentRevision, target.currentRevision + 1] } : {}),
        ...(customer.id !== target.customerId ? { customer: [target.customer.name, customer.name] } : {}),
        ...diffFields(
          { ...base, grandTotal: base.grandTotal.toFixed(2) },
          { ...data, grandTotal: content.grandTotal },
          ["quoteDate", "validUntil", "grandTotal", "notes", "terms"],
        ),
        ...lineChanges(before, lineTexts),
      };
      if (Object.keys(changes).length > 0) {
        await logActivity(tx, {
          ...person(ctx),
          entityType: "quotation",
          entityId: target.id,
          entityLabel: quoteLabel({ number: target.number, customer }),
          action: "update",
          changes,
        });
      }
      return target;
    });
  } catch (error) {
    const meanwhile = isTaken(error) ? await savedBefore() : null;
    if (meanwhile) return meanwhile;
    if (!(error instanceof Outdated)) throw error;
    return errorState(
      error.what === "quotation" ? t("problems.changedMeanwhile") : (await getTranslations("enquiries"))("alreadyLinked"),
      { values: raw },
    );
  }

  refresh();
  return {
    status: "success",
    message: revising
      ? t("versionSaved", { number: saved.number, version: target.currentRevision + 1 })
      : t("saved", { number: saved.number }),
    data: { id: saved.id, send: intent === "send" },
  };
}

async function addVersion(
  tx: ScopedTx,
  ctx: AppContext,
  quotationId: string,
  content: Omit<Prisma.QuotationVersionUncheckedCreateInput, "companyId" | "quotationId" | "createdById" | "items">,
  rows: Omit<Prisma.QuotationItemCreateManyInput, "versionId">[],
) {
  const version = await tx.quotationVersion.create({
    data: { ...content, companyId: ctx.user.companyId, quotationId, createdById: ctx.user.id },
    select: { id: true },
  });
  await tx.quotationItem.createMany({ data: rows.map((row) => ({ ...row, versionId: version.id })) });
}

// ── The next steps: discard, delete, sent, won, lost, open again ──

type Step = { id: string; /** The version the person saw. */ revision: number };

/** The quotation an action is about, when that step is allowed from where it is now. */
async function stepTarget(ctx: AppContext, { id, revision }: Step, move: QuotationMove) {
  const t = await getTranslations("quotations");
  const target = await getQuotation(ctx.db, String(id));
  if (!target) return { problem: errorState<undefined>(t("problems.notFound")) };
  if (target.customer.deletedAt) return { problem: errorState<undefined>(t("problems.customerDeleted")) };
  // The order would lose its quotation. Cancel the order first (plans/07-orders.md, default 6).
  const order = move === "BACK" ? liveOrder(target.orders) : null;
  if (order) {
    refresh();
    return { problem: errorState<undefined>(t("problems.hasOrder", { number: order.number })) };
  }
  if (target.currentRevision !== Number(revision) || !canMove(target, move)) {
    refresh(); // the screen then shows what the other person did
    return { problem: errorState<undefined>(t("problems.changedMeanwhile")) };
  }
  return { target };
}

const asSeen = (target: QuoteDetail) => ({
  id: target.id,
  status: target.status,
  currentRevision: target.currentRevision,
  updatedAt: target.updatedAt,
});

/** Throws the draft of a new version away; the one the buyer has counts again. */
export async function discardVersionAction(step: Step): Promise<FormState> {
  const t = await getTranslations("quotations");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const { target, problem } = await stepTarget(ctx, step, "DISCARD");
  if (problem) return problem;

  const draft = currentVersion(target);
  const back = target.versions.find((version) => version.revision === target.currentRevision - 1) as QuoteVersion;
  const done = await ctx.db.$transaction(async (tx) => {
    const { count } = await tx.quotation.updateMany({
      where: asSeen(target),
      data: {
        status: "SENT",
        currentRevision: back.revision,
        quoteDate: back.quoteDate,
        validUntil: back.validUntil,
        grandTotal: back.grandTotal,
      },
    });
    if (count === 0) return false;
    await tx.quotationVersion.delete({ where: { id: draft.id } });
    await logActivity(tx, {
      ...person(ctx),
      entityType: "quotation",
      entityId: target.id,
      entityLabel: quoteLabel(target),
      action: "version_discard",
      changes: { version: [draft.revision, back.revision], grandTotal: [draft.grandTotal.toFixed(2), back.grandTotal.toFixed(2)] },
    });
    return true;
  });
  refresh();
  return done
    ? { status: "success", message: t("discarded", { version: draft.revision, back: back.revision }) }
    : errorState(t("problems.changedMeanwhile"));
}

/** A draft that was never sent, by the person who made it or the owner. Its number stays unused. */
export async function deleteQuotationAction(step: Step): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("quotations");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const target = await getQuotation(db, String(step.id));
  if (!target) return errorState(t("problems.notFound"));
  if (target.createdById !== user.id && !can(user.role, "quotations.deleteAny")) return errorState(te("noPermission"));
  if (target.currentRevision !== Number(step.revision) || !canMove(target, "DELETE") || target.sentAt) {
    refresh();
    return errorState(t("problems.changedMeanwhile"));
  }

  const done = await db.$transaction(async (tx) => {
    // Its follow-ups stay with the customer. (The database would unlink them too.)
    await tx.followUp.updateMany({ where: { quotationId: target.id }, data: { quotationId: null } });
    const { count } = await tx.quotation.deleteMany({ where: { ...asSeen(target), sentAt: null } });
    if (count === 0) throw new Outdated("quotation");
    await logActivity(tx, {
      ...person(ctx),
      entityType: "quotation",
      entityId: target.id,
      entityLabel: quoteLabel(target),
      action: "delete",
    });
    return true;
  }).catch((error: unknown) => {
    if (error instanceof Outdated) return false;
    throw error;
  });
  if (!done) {
    refresh();
    return errorState(t("problems.changedMeanwhile"));
  }
  return { status: "success", message: t("deleted", { number: target.number }) }; // the screen moves on to the list
}

/** Printed, mailed or handed over: the same as sending, without WhatsApp. */
export async function markSentAction(input: Step & { language: string; redate: boolean }): Promise<FormState> {
  const t = await getTranslations("quotations");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const result = await sendQuotation(ctx, {
    id: String(input.id),
    revision: Number(input.revision),
    language: languageOf(input.language),
    redate: input.redate === true,
    message: null,
  });
  refresh();
  if ("problem" in result) return errorState(t(`problems.${result.problem}`));
  return { status: "success", message: await sentMessage(result) };
}

async function sentMessage({ number, planned }: { number: string; planned: number }): Promise<string> {
  const t = await getTranslations("quotations");
  return [t("markedSent", { number }), ...(planned > 0 ? [t("planned", { count: planned })] : [])].join(" · ");
}

export async function markWonAction(step: Step): Promise<FormState> {
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  return changeStatus(ctx, step, "WON");
}

export async function markQuoteLostAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState(te("noPermission"));
  const raw = readForm(formData, LOST_FIELDS);
  const parsed = lostSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { id, revision } = readForm(formData, ["id", "revision"]);
  const result = await changeStatus(ctx, { id, revision: Number(revision) }, "LOST", parsed.data);
  return result.status === "error" ? { ...result, values: raw } : result;
}

export async function reopenQuotationAction(step: Step): Promise<FormState> {
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  return changeStatus(ctx, step, "BACK");
}

const STATUS_AFTER = { WON: "WON", LOST: "LOST", BACK: "SENT" } as const satisfies Partial<Record<QuotationMove, QuotationStatus>>;

async function changeStatus(
  ctx: AppContext,
  step: Step,
  move: keyof typeof STATUS_AFTER,
  lost: { lostReason: LostReason | null; lostNote: string | null } = { lostReason: null, lostNote: null },
): Promise<FormState> {
  const t = await getTranslations("quotations");
  const { target, problem } = await stepTarget(ctx, step, move);
  if (problem) return problem;
  const status = STATUS_AFTER[move];
  const who = person(ctx);

  const done = await ctx.db.$transaction(async (tx) => {
    const { count } = await tx.quotation.updateMany({
      where: asSeen(target),
      data: { status, closedAt: move === "BACK" ? null : new Date(), ...lost },
    });
    if (count === 0) return null;
    await logActivity(tx, {
      ...who,
      entityType: "quotation",
      entityId: target.id,
      entityLabel: quoteLabel(target),
      action: "status",
      changes: diffFields(target, { status, ...lost }, ["status", "lostReason", "lostNote"]),
    });
    const all = { ...who, quotation: target, customer: target.customer };
    const its = { ...who, quotationId: target.id, enquiryId: target.enquiryId };
    if (move === "BACK") {
      const reopened = await reopenWithQuotation(tx, all);
      return { closed: 0, reopened, enquiry: await enquiryReopened(tx, its) };
    }
    const closed = await closeWithQuotation(tx, all);
    const enquiry = move === "WON" ? await enquiryWon(tx, its) : await enquiryLost(tx, its, lost);
    return { closed, reopened: 0, enquiry };
  });

  refresh();
  if (!done) return errorState(t("problems.changedMeanwhile"));
  const tf = await getTranslations("followUps");
  const tq = await getTranslations("enquiries");
  return {
    status: "success",
    message: [
      t("statusChanged", { number: target.number, status: t(`states.${status}`) }),
      ...(done.enquiry ? [t("enquiryToo", { status: tq(`statuses.${done.enquiry}`) })] : []),
      ...(done.closed > 0 ? [tf("enquiryClosed", { count: done.closed })] : []),
      ...(done.reopened > 0 ? [tf("enquiryReopened", { count: done.reopened })] : []),
    ].join(" · "),
  };
}

// ── The buyer's link ──

export async function switchOffLinkAction(id: string): Promise<FormState> {
  const t = await getTranslations("quotations");
  const ctx = await getActionContext("quotations.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const target = await getQuotation(ctx.db, String(id));
  if (!target) return errorState(t("problems.notFound"));
  await ctx.db.$transaction(async (tx) => {
    const count = await closeLinks(tx, { kind: "quotation", id: target.id });
    if (count === 0) return; // off already
    await logActivity(tx, {
      ...person(ctx),
      entityType: "quotation",
      entityId: target.id,
      entityLabel: quoteLabel(target),
      action: "link_off",
    });
  });
  refresh();
  return { status: "success", message: (await getTranslations("sending"))("linkOffDone") };
}
