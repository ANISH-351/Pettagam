"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { EnquirySource, EnquiryStatus, LostReason } from "@/generated/prisma/enums";
import { readForm, type FormState } from "@/lib/forms";
import { closeWithEnquiry, handOverWithEnquiry, reopenWithEnquiry } from "@/features/follow-ups/with-enquiry";
import { decidingQuotation } from "@/features/quotations/status";
import { can } from "@/lib/permissions";
import { normalizeIndianMobile } from "@/lib/phone";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { onceId, savedAlready } from "@/server/once";
import { linkEnquiry } from "./link";
import {
  enquiryStaff,
  findSameNumber,
  getEnquiry,
  SOURCE_COOKIE,
  statusBefore,
} from "./queries";
import { NOBODY, resolveCustomer, type SameNumber } from "./same-number";
import { ENQUIRY_FIELDS, ENQUIRY_FORM_FIELDS, enquirySchema, LOST_FIELDS, lostSchema } from "./schemas";
import { isOpen, statusAfter, type StatusMove } from "./status";

export type EnquiryFormData = {
  /** The saved enquiry, after a successful save. */
  id?: string;
  /** Who else has this number: the form asks which customer it is, or "Open it / Add anyway". */
  same?: SameNumber;
};

type EnquiryFormState = FormState<EnquiryFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

const withDeleted = ({ user }: AppContext) => can(user.role, "customers.delete");

// ── The same-number check, when the mobile field is left ──

export async function checkEnquiryPhoneAction(input: { phone: string; exceptId?: string }): Promise<SameNumber> {
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return NOBODY;
  const phone = normalizeIndianMobile(String(input.phone));
  return findSameNumber(ctx.db, phone, { exceptId: input.exceptId, withDeleted: withDeleted(ctx) });
}

// ── Add ──

export async function createEnquiryAction(_previous: EnquiryFormState, formData: FormData): Promise<EnquiryFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("enquiries");
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const id = onceId(user, formData);
  if (id && (await db.enquiry.findUnique({ where: { id }, select: { id: true } }))) return savedAlready(null);
  const raw = readForm(formData, ENQUIRY_FORM_FIELDS);
  const parsed = enquirySchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { data } = parsed;

  // Opened from a customer's page: the enquiry is theirs, whatever number they call from.
  const forCustomerId = String(formData.get("forCustomerId") ?? "");
  const known = forCustomerId
    ? await db.customer.findUnique({ where: { id: forCustomerId, deletedAt: null }, select: { id: true, name: true } })
    : null;
  const same = await findSameNumber(db, data.phone, { withDeleted: withDeleted(ctx) });
  const customer = resolveCustomer(raw.customerId, known, same);
  if (customer === "ask") {
    return errorState(t("whichCustomer"), {
      fieldErrors: { customerId: t("whichCustomer") },
      values: raw,
      data: { same },
    });
  }
  if (same.open.length > 0 && formData.get("confirmSame") !== "1") {
    return errorState(t("sameOpenTitle"), { values: raw, data: { same } });
  }

  const created = await db.$transaction(async (tx) => {
    const enquiry = await tx.enquiry.create({
      data: {
        ...data,
        id,
        companyId: user.companyId,
        customerId: customer?.id ?? null,
        assignedToId: user.id,
        createdById: user.id,
      },
      select: { id: true, name: true },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "enquiry",
      entityId: enquiry.id,
      entityLabel: enquiry.name,
      action: "create",
      changes: customer ? { customer: [null, customer.name] } : null,
    });
    return enquiry;
  });

  await rememberSource(data.source);
  refresh();
  return {
    status: "success",
    message: customer && customer.name !== created.name
      ? t("addedLinked", { name: created.name, customer: customer.name })
      : t("added", { name: created.name }),
    data: { id: created.id },
  };
}

async function rememberSource(source: EnquirySource) {
  (await cookies()).set(SOURCE_COOKIE, source, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

// ── Edit ──

export async function updateEnquiryAction(_previous: EnquiryFormState, formData: FormData): Promise<EnquiryFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("enquiries");
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await getEnquiry(db, String(formData.get("id") ?? ""));
  if (!target) return errorState(t("notFound"));
  if (target.deletedAt) return errorState(t("deletedCantEdit"));

  const raw = readForm(formData, ENQUIRY_FORM_FIELDS);
  const parsed = enquirySchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { data } = parsed;

  // Someone whose login was turned off can stay on an enquiry, but can't be given a new one.
  const assignee =
    raw.assignedToId === (target.assignedToId ?? "")
      ? target.assignedTo
      : (await enquiryStaff(db)).find((person) => person.id === raw.assignedToId);
  if (assignee === undefined) {
    return errorState(te("formHasErrors"), { fieldErrors: { assignedToId: te("invalidChoice") }, values: raw });
  }

  // Only a new number is looked up again: the old one was already answered.
  const newNumber = data.phone !== target.phone;
  const same = newNumber
    ? await findSameNumber(db, data.phone, { exceptId: target.id, withDeleted: withDeleted(ctx) })
    : NOBODY;
  const customer = resolveCustomer(raw.customerId, target.customer, same);
  if (customer === "ask") {
    return errorState(t("whichCustomer"), {
      fieldErrors: { customerId: t("whichCustomer") },
      values: raw,
      data: { same },
    });
  }
  if (same.open.length > 0 && formData.get("confirmSame") !== "1") {
    return errorState(t("sameOpenTitle"), { values: raw, data: { same } });
  }

  const changes: Changes = diffFields(target, data as Partial<typeof target>, ENQUIRY_FIELDS) ?? {};
  const customerId = customer?.id ?? null;
  const assignedToId = assignee?.id ?? null;
  if (customerId !== target.customerId) changes.customer = [target.customer?.name ?? null, customer?.name ?? null];
  if (assignedToId !== target.assignedToId) {
    changes.assignedTo = [target.assignedTo?.name ?? null, assignee?.name ?? null];
  }

  let handedOver = 0;
  if (Object.keys(changes).length > 0) {
    await db.$transaction(async (tx) => {
      await tx.enquiry.update({ where: { id: target.id }, data: { ...data, customerId, assignedToId } });
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "enquiry",
        entityId: target.id,
        entityLabel: data.name,
        action: "update",
        changes,
      });
      if (changes.assignedTo && assignee) {
        const who = { companyId: user.companyId, userId: user.id, enquiry: { id: target.id, name: data.name } };
        handedOver = await handOverWithEnquiry(tx, who, target.assignedTo, assignee);
      }
    });
  }

  refresh();
  const tc = await getTranslations("common");
  const tf = await getTranslations("followUps");
  return {
    status: "success",
    message:
      handedOver > 0
        ? `${tc("saved")} · ${tf("enquiryHandedOver", { count: handedOver, person: assignee?.name ?? "" })}`
        : tc("saved"),
    data: { id: target.id },
  };
}

// ── Status ──

/** Quoted, Won, or a step back. Lost needs a reason: markLostAction. */
export async function moveEnquiryAction(input: {
  id: string;
  /** The status the person saw: if someone changed it meanwhile, nothing happens. */
  from: EnquiryStatus;
  move: Exclude<StatusMove, "LOST">;
}): Promise<FormState> {
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  if ((input.move as StatusMove) === "LOST") return errorState((await getTranslations("errors"))("generic"));
  return changeStatus(ctx, String(input.id), input.from, input.move);
}

export async function markLostAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return errorState(te("noPermission"));

  const raw = readForm(formData, LOST_FIELDS);
  const parsed = lostSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { id, from } = readForm(formData, ["id", "from"]);
  const result = await changeStatus(ctx, id, from, "LOST", parsed.data);
  return result.status === "error" ? { ...result, values: raw } : result;
}

async function changeStatus(
  { db, user }: AppContext,
  id: string,
  from: string,
  move: StatusMove,
  lost: { lostReason: LostReason | null; lostNote: string | null } = { lostReason: null, lostNote: null },
): Promise<FormState> {
  const t = await getTranslations("enquiries");
  const target = await db.enquiry.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      status: true,
      lostReason: true,
      lostNote: true,
      deletedAt: true,
      quotations: { select: { number: true, status: true, currentRevision: true } },
    },
  });
  if (!target) return errorState(t("notFound"));
  if (target.deletedAt) return errorState(t("deletedCantEdit"));
  const deciding = decidingQuotation(target.status, target.quotations);
  if (deciding && move !== "QUOTED") {
    refresh();
    return errorState(t("quoteDecides", { number: deciding.number }));
  }

  const next = await db.$transaction(async (tx) => {
    if (target.status !== from) return null;
    const before = move === "BACK" ? await statusBefore(tx, target.id, target.status) : null;
    const status = statusAfter(target.status, move, before);
    if (!status) return null;
    // The status in the filter: of two people tapping at once, only one changes it.
    const { count } = await tx.enquiry.updateMany({
      where: { id: target.id, status: target.status, deletedAt: null },
      data: { status, ...lost },
    });
    if (count === 0) return null;
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "enquiry",
      entityId: target.id,
      entityLabel: target.name,
      action: "status",
      changes: diffFields(target, { status, ...lost }, ["status", "lostReason", "lostNote"]),
    });
    // Its follow-ups: Won and Lost close the open ones, "Open again" brings those back.
    const who = { companyId: user.companyId, userId: user.id, enquiry: target };
    const [wasOpen, nowOpen] = [isOpen(target.status), isOpen(status)];
    return {
      status,
      closed: wasOpen && !nowOpen ? await closeWithEnquiry(tx, who) : 0,
      reopened: !wasOpen && nowOpen ? await reopenWithEnquiry(tx, who) : 0,
    };
  });

  refresh(); // also when someone else was faster: the screen then shows what they did
  if (!next) return errorState(t("changedMeanwhile"));
  const tf = await getTranslations("followUps");
  return {
    status: "success",
    message: [
      t("statusChanged", { name: target.name, status: t(`statuses.${next.status}`) }),
      ...(next.closed > 0 ? [tf("enquiryClosed", { count: next.closed })] : []),
      ...(next.reopened > 0 ? [tf("enquiryReopened", { count: next.reopened })] : []),
    ].join(" · "),
  };
}

// ── Link to a customer who is already there ──

export async function linkCustomerAction(input: { enquiryId: string; customerId: string }): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("enquiries");
  const ctx = await getActionContext("enquiries.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const customer = await db.customer.findUnique({
    where: { id: String(input.customerId), deletedAt: null },
    select: { id: true, name: true },
  });
  if (!customer) return errorState((await getTranslations("customers"))("notFound"));
  const linked = await db.$transaction((tx) =>
    linkEnquiry(tx, { companyId: user.companyId, userId: user.id, enquiryId: String(input.enquiryId), customer }),
  );
  refresh();
  return linked
    ? { status: "success", message: t("linkedTo", { customer: customer.name }) }
    : errorState(t("alreadyLinked"));
}

// ── Delete and restore (owner) ──

export async function deleteEnquiryAction(id: string): Promise<FormState> {
  return setDeleted(id, true);
}

export async function restoreEnquiryAction(id: string): Promise<FormState> {
  return setDeleted(id, false);
}

/** Deleting only hides the enquiry; its history stays. */
async function setDeleted(id: string, deleted: boolean): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("enquiries");
  const ctx = await getActionContext("enquiries.delete");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await db.enquiry.findUnique({ where: { id }, select: { id: true, name: true, deletedAt: true } });
  if (!target) return errorState(t("notFound"));
  const message = deleted ? t("deleted", { name: target.name }) : t("restored", { name: target.name });
  if ((target.deletedAt !== null) === deleted) return { status: "success", message };

  await db.$transaction(async (tx) => {
    await tx.enquiry.update({ where: { id: target.id }, data: { deletedAt: deleted ? new Date() : null } });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "enquiry",
      entityId: target.id,
      entityLabel: target.name,
      action: deleted ? "delete" : "restore",
    });
  });

  refresh();
  return { status: "success", message };
}
