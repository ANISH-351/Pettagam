"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { linkEnquiry } from "@/features/enquiries/link";
import { waitingCheques } from "@/features/cheques/queries";
import { openInvoices } from "@/features/invoices/queries";
import { openOrders } from "@/features/orders/queries";
import { readForm, type FormState } from "@/lib/forms";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import { can } from "@/lib/permissions";
import { normalizeIndianMobile } from "@/lib/phone";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext, getAppContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import type { ScopedDb } from "@/server/tenant";
import { findDuplicates, type DuplicateMatch } from "./queries";
import {
  CREDIT_FIELDS,
  CUSTOMER_COLUMNS,
  CUSTOMER_FIELDS,
  creditSchema,
  customerDetailsSchema,
  customerSchema,
  type CustomerInput,
} from "./schemas";

export type CustomerFormData = {
  /** The saved customer, after a successful save. */
  id?: string;
  /** Other customers with the same mobile or GSTIN: the form asks "Open X / Add anyway". */
  duplicates?: DuplicateMatch[];
};

type CustomerFormState = FormState<CustomerFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

const tagKey = (tag: string) => tag.toLocaleLowerCase("en-IN");

/** Uses the spelling a tag already has in this company ("Export", not a new "export"). */
async function canonicalTags(db: ScopedDb, tags: string[]): Promise<string[]> {
  if (tags.length === 0) return tags;
  // `in` ignores capital letters here (utf8mb4_unicode_ci), so "export" finds "Export".
  const existing = await db.customerTag.findMany({ where: { name: { in: tags } }, select: { name: true } });
  const byKey = new Map(existing.map((tag) => [tagKey(tag.name), tag.name]));
  return tags.map((tag) => byKey.get(tagKey(tag)) ?? tag);
}

type CustomerColumns = Partial<Omit<CustomerInput, "tags">>;

/** Parsed form values → Customer columns (the amount as an exact decimal string). */
function toColumns(data: CustomerColumns): Omit<CustomerColumns, "creditLimit"> & { creditLimit?: string | null } {
  const { creditLimit, ...rest } = data;
  return creditLimit === undefined ? rest : { ...rest, creditLimit: creditLimit ? creditLimit.toFixed(2) : null };
}

// ── Duplicate check, while typing ──

/** Called when the mobile, WhatsApp or GSTIN field loses focus. */
export async function checkDuplicatesAction(input: {
  phone: string;
  whatsappPhone: string;
  gstin: string;
  exceptId?: string;
}): Promise<DuplicateMatch[]> {
  const { user, db } = await getAppContext();
  if (!can(user.role, "customers.create") && !can(user.role, "customers.edit")) return [];
  const gstin = cleanGstin(input.gstin);
  return findDuplicates(db, {
    phones: [normalizeIndianMobile(input.phone), normalizeIndianMobile(input.whatsappPhone)],
    gstin: isValidGstin(gstin) ? gstin : null,
    exceptId: input.exceptId,
  });
}

// ── Add ──

/** The enquiry was linked, deleted or restored elsewhere while the form was open. */
class EnquiryTaken extends Error {}

export async function createCustomerAction(_previous: CustomerFormState, formData: FormData): Promise<CustomerFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("customers");
  const ctx = await getActionContext("customers.create");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  // Sales can't set credit terms: those fields are ignored for them.
  const withCredit = can(user.role, "customers.editCredit");
  const raw = readForm(formData, CUSTOMER_FIELDS);
  const parsed = (withCredit ? customerSchema : customerDetailsSchema).safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { tags: typedTags, ...data } = parsed.data;

  // "Add as customer" on an enquiry: the two are linked in the same step.
  const enquiryId = String(formData.get("enquiryId") ?? "");
  if (enquiryId && !can(user.role, "enquiries.manage")) return errorState(te("noPermission"));

  if (formData.get("confirmDuplicate") !== "1") {
    const duplicates = await findDuplicates(db, { phones: [data.phone, data.whatsappPhone], gstin: data.gstin });
    if (duplicates.length > 0) return errorState(t("duplicateFound"), { values: raw, data: { duplicates } });
  }

  const tags = await canonicalTags(db, typedTags);
  const created = await db
    .$transaction(async (tx) => {
      const customer = await tx.customer.create({
        data: {
          ...toColumns(data),
          name: data.name,
          companyId: user.companyId,
          createdById: user.id,
          tags: { create: tags.map((name) => ({ name, companyId: user.companyId })) },
        },
        select: { id: true, name: true },
      });
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "customer",
        entityId: customer.id,
        entityLabel: customer.name,
        action: "create",
      });
      if (enquiryId) {
        const linked = await linkEnquiry(tx, { companyId: user.companyId, userId: user.id, enquiryId, customer });
        if (!linked) throw new EnquiryTaken(); // takes the new customer back too
      }
      return customer;
    })
    .catch((error: unknown) => {
      if (error instanceof EnquiryTaken) return null;
      throw error;
    });
  if (!created) return errorState((await getTranslations("enquiries"))("alreadyLinked"), { values: raw });

  refresh();
  return { status: "success", message: t("added", { name: created.name }), data: { id: created.id } };
}

// ── Edit ──

export async function updateCustomerAction(_previous: CustomerFormState, formData: FormData): Promise<CustomerFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("customers");
  const ctx = await getActionContext();
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;
  const editDetails = can(user.role, "customers.edit");
  const editCredit = can(user.role, "customers.editCredit");
  if (!editDetails && !editCredit) return errorState(te("noPermission"));

  const id = String(formData.get("id") ?? "");
  const target = await db.customer.findUnique({ where: { id }, include: { tags: { select: { name: true } } } });
  if (!target) return errorState(t("notFound"));
  if (target.deletedAt) return errorState(t("deletedCantEdit"));

  const raw = readForm(formData, CUSTOMER_FIELDS);
  const schema = editDetails ? (editCredit ? customerSchema : customerDetailsSchema) : creditSchema;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { tags: typedTags, ...data } = parsed.data as Partial<CustomerInput>;

  // Warn only about a number or GSTIN that changed: an old duplicate was already accepted.
  if (editDetails && formData.get("confirmDuplicate") !== "1") {
    const known = [target.phone, target.whatsappPhone];
    const phones = [data.phone ?? null, data.whatsappPhone ?? null].filter((phone) => phone && !known.includes(phone));
    const gstin = data.gstin && data.gstin !== target.gstin ? data.gstin : null;
    const duplicates = await findDuplicates(db, { phones, gstin, exceptId: target.id });
    if (duplicates.length > 0) return errorState(t("duplicateFound"), { values: raw, data: { duplicates } });
  }

  const isCredit = (field: string) => (CREDIT_FIELDS as readonly string[]).includes(field);
  const fields = CUSTOMER_COLUMNS.filter((field) => (isCredit(field) ? editCredit : editDetails));
  const changes: Changes = diffFields(target, data as Partial<typeof target>, fields) ?? {};

  const oldTags = target.tags.map((tag) => tag.name);
  const newTags = typedTags ? await canonicalTags(db, typedTags) : oldTags;
  const oldKeys = new Set(oldTags.map(tagKey));
  const newKeys = new Set(newTags.map(tagKey));
  const tagsChanged = oldKeys.size !== newKeys.size || [...newKeys].some((key) => !oldKeys.has(key));
  if (tagsChanged) changes.tags = [oldTags.join(", ") || null, newTags.join(", ") || null];

  if (Object.keys(changes).length > 0) {
    await db.$transaction(async (tx) => {
      const columns: CustomerColumns = Object.fromEntries(
        fields.filter((field) => field in changes).map((field) => [field, data[field]]),
      );
      await tx.customer.update({ where: { id: target.id }, data: toColumns(columns) });
      if (tagsChanged) {
        const removed = oldTags.filter((tag) => !newKeys.has(tagKey(tag)));
        const added = newTags.filter((tag) => !oldKeys.has(tagKey(tag)));
        if (removed.length > 0) await tx.customerTag.deleteMany({ where: { customerId: target.id, name: { in: removed } } });
        if (added.length > 0) {
          await tx.customerTag.createMany({
            data: added.map((name) => ({ name, customerId: target.id, companyId: user.companyId })),
          });
        }
      }
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "customer",
        entityId: target.id,
        entityLabel: data.name ?? target.name,
        action: "update",
        changes,
      });
    });
  }

  refresh();
  const tc = await getTranslations("common");
  return { status: "success", message: tc("saved"), data: { id: target.id } };
}

// ── Delete and restore (owner) ──

export async function deleteCustomerAction(id: string): Promise<FormState> {
  return setDeleted(id, true);
}

export async function restoreCustomerAction(id: string): Promise<FormState> {
  return setDeleted(id, false);
}

/**
 * Deleting only hides the customer: their history and old documents stay as they are.
 * A customer with open orders can't be deleted (plans/07-orders.md, default 26), nor one with unpaid bills
 * (plans/08-invoices.md, default 27).
 */
async function setDeleted(id: string, deleted: boolean): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("customers");
  const ctx = await getActionContext("customers.delete");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await db.customer.findUnique({ where: { id }, select: { id: true, name: true, deletedAt: true } });
  if (!target) return errorState(t("notFound"));
  const message = deleted ? t("deleted", { name: target.name }) : t("restored", { name: target.name });
  if ((target.deletedAt !== null) === deleted) return { status: "success", message };

  // Their open orders would stand in the list with nobody to deliver to.
  const open = deleted ? await openOrders(db, target.id) : [];
  if (open.length > 0) {
    const numbers = open.slice(0, 3).map(({ number }) => number).join(", ") + (open.length > 3 ? " …" : "");
    return errorState(t("hasOpenOrders", { name: target.name, count: open.length, numbers }));
  }
  const unpaid = deleted ? await openInvoices(db, target.id) : [];
  if (unpaid.length > 0) {
    const numbers = unpaid.slice(0, 3).map(({ number }) => number).join(", ") + (unpaid.length > 3 ? " …" : "");
    return errorState(t("hasUnpaidBills", { name: target.name, count: unpaid.length, numbers }));
  }

  // It can still bounce: then their bills are open again, and somebody has to call them.
  const cheques = deleted ? await waitingCheques(db, target.id) : [];
  if (cheques.length > 0) {
    const numbers = cheques.slice(0, 3).map(({ chequeNumber }) => chequeNumber).join(", ") + (cheques.length > 3 ? " …" : "");
    return errorState(t("hasCheques", { name: target.name, numbers }));
  }

  await db.$transaction(async (tx) => {
    await tx.customer.update({ where: { id: target.id }, data: { deletedAt: deleted ? new Date() : null } });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "customer",
      entityId: target.id,
      entityLabel: target.name,
      action: deleted ? "delete" : "restore",
    });
  });

  refresh();
  return { status: "success", message };
}
