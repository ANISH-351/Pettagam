"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { readForm, type FormState } from "@/lib/forms";
import { can } from "@/lib/permissions";
import { diffFields, logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import type { ScopedTx } from "@/server/tenant";
import { findSameName, isItemUsed, itemCategories, type SameNameItem } from "./queries";
import { ITEM_FIELDS, itemSchema, type ItemInput } from "./schemas";

export type ItemFormData = {
  /** The saved item, after a successful save. */
  id?: string;
  /** The item that already has this name: the form offers to open or restore it. */
  sameName?: SameNameItem;
};

type ItemFormState = FormState<ItemFormData>;

const errorState = <D,>(message: string, extra?: Partial<FormState<D>>): FormState<D> => ({
  status: "error",
  message,
  ...extra,
});

/** Parsed form values → Item columns: the amount as text, and a category spelled as it already is ("Fabric", not a new "fabric"). */
async function toColumns(tx: ScopedTx, data: ItemInput) {
  const key = data.category?.toLocaleLowerCase("en-IN");
  const existing = key ? (await itemCategories(tx)).find((name) => name.toLocaleLowerCase("en-IN") === key) : undefined;
  return { ...data, defaultRate: data.defaultRate?.toFixed(2) ?? null, category: existing ?? data.category };
}

// ── Same-name check, when the name field is left ──

export async function checkItemNameAction(input: { name: string; exceptId?: string }): Promise<SameNameItem | null> {
  const ctx = await getActionContext("items.manage");
  if (!ctx) return null;
  // Only the owner can restore, so only the owner hears about a deleted item.
  const withDeleted = !input.exceptId && can(ctx.user.role, "items.delete");
  return findSameName(ctx.db, String(input.name).slice(0, 200), { exceptId: input.exceptId, withDeleted });
}

// ── Add ──

export async function createItemAction(_previous: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("items");
  const ctx = await getActionContext("items.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const raw = readForm(formData, ITEM_FIELDS);
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { data } = parsed;

  // An item in use blocks the name; a deleted one only asks the owner "restore it instead?", once.
  const askRestore = can(user.role, "items.delete") && formData.get("confirmNew") !== "1";
  const sameName = await findSameName(db, data.name, { withDeleted: askRestore });
  if (sameName) {
    return errorState(sameName.deleted ? t("sameNameDeleted") : t("sameName"), {
      fieldErrors: sameName.deleted ? undefined : { name: t("sameName") },
      values: raw,
      data: { sameName },
    });
  }

  const created = await db.$transaction(async (tx) => {
    const item = await tx.item.create({
      data: { ...(await toColumns(tx, data)), companyId: user.companyId },
      select: { id: true, name: true },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "item",
      entityId: item.id,
      entityLabel: item.name,
      action: "create",
    });
    return item;
  });

  refresh();
  return { status: "success", message: t("added", { name: created.name }), data: { id: created.id } };
}

// ── Edit ──

export async function updateItemAction(_previous: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("items");
  const ctx = await getActionContext("items.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const id = String(formData.get("id") ?? "");
  const target = await db.item.findUnique({ where: { id } });
  if (!target) return errorState(t("notFound"));
  if (target.deletedAt) return errorState(t("deletedCantEdit"));

  const raw = readForm(formData, ITEM_FIELDS);
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { data } = parsed;

  const sameName = await findSameName(db, data.name, { exceptId: target.id });
  if (sameName) {
    return errorState(t("sameName"), { fieldErrors: { name: t("sameName") }, values: raw, data: { sameName } });
  }
  if (data.unit !== target.unit && (await isItemUsed(db, target.id))) {
    return errorState(te("formHasErrors"), { fieldErrors: { unit: t("unitLocked") }, values: { ...raw, unit: target.unit } });
  }

  await db.$transaction(async (tx) => {
    const columns = await toColumns(tx, data);
    // As numbers: 185 and "185.00" are the same rate.
    const before = { ...target, defaultRate: target.defaultRate?.toFixed(2) ?? null, gstRate: Number(target.gstRate) };
    const changes = diffFields(before, { ...columns, gstRate: Number(columns.gstRate) }, ITEM_FIELDS);
    if (!changes) return;
    await tx.item.update({ where: { id: target.id }, data: columns });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "item",
      entityId: target.id,
      entityLabel: columns.name,
      action: "update",
      changes,
    });
  });

  refresh();
  const tc = await getTranslations("common");
  return { status: "success", message: tc("saved"), data: { id: target.id } };
}

// ── Delete and restore (owner) ──

export async function deleteItemAction(id: string): Promise<FormState> {
  return setDeleted(id, true);
}

export async function restoreItemAction(id: string): Promise<FormState> {
  return setDeleted(id, false);
}

/** Deleting only hides the item: documents keep their own copy of its name, rate and GST. */
async function setDeleted(id: string, deleted: boolean): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("items");
  const ctx = await getActionContext("items.delete");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await db.item.findUnique({ where: { id }, select: { id: true, name: true, deletedAt: true } });
  if (!target) return errorState(t("notFound"));
  const message = deleted ? t("deleted", { name: target.name }) : t("restored", { name: target.name });
  if ((target.deletedAt !== null) === deleted) return { status: "success", message };

  if (!deleted) {
    const sameName = await findSameName(db, target.name, { exceptId: target.id });
    if (sameName) return errorState(t("restoreNameTaken", { name: sameName.name }));
  }

  await db.$transaction(async (tx) => {
    await tx.item.update({ where: { id: target.id }, data: { deletedAt: deleted ? new Date() : null } });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "item",
      entityId: target.id,
      entityLabel: target.name,
      action: deleted ? "delete" : "restore",
    });
  });

  refresh();
  return { status: "success", message };
}
