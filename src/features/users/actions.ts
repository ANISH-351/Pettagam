"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Prisma } from "@/generated/prisma/client";
import type { Language } from "@/generated/prisma/enums";
import { languageToLocale } from "@/i18n/config";
import { readForm, type FormState } from "@/lib/forms";
import { formatPhone } from "@/lib/phone";
import { diffFields, logActivity } from "@/server/activity-log";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import { generateTempPassword, hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db";
import { translatedFieldErrors } from "@/server/form-errors";
import { setLocaleCookie } from "@/server/locale";
import { USER_FIELDS, userSchema, type UserInput } from "./schemas";

/** What the owner sees once after adding a user or resetting a password. */
export type LoginShare = {
  name: string;
  login: string;
  password: string;
  shareText: string;
  /** The person's own WhatsApp number, when they log in with a mobile number. */
  whatsappTo: string | null;
  url: string;
};

function loginUrl(): string {
  return `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "")}/login`;
}

/** The login details, written in the language the person reads the app in. */
async function loginShare(
  person: { name: string; phone: string | null; email: string | null; language: Language },
  companyName: string,
  password: string,
): Promise<LoginShare> {
  const t = await getTranslations({ locale: languageToLocale(person.language), namespace: "users" });
  const login = person.phone ? formatPhone(person.phone) : (person.email ?? "");
  const url = loginUrl();
  return {
    name: person.name,
    login,
    password,
    url,
    whatsappTo: person.phone,
    shareText: t("shareText", { name: person.name, company: companyName, url, login, password }),
  };
}

async function errorState<D>(message: string, extra?: Partial<FormState<D>>): Promise<FormState<D>> {
  return { status: "error", message, ...extra };
}

/** Logins are unique across every company: a phone or email can belong to only one user. */
async function loginTakenErrors(data: UserInput, exceptUserId?: string): Promise<Record<string, string>> {
  const t = await getTranslations("errors");
  const errors: Record<string, string> = {};
  const notMe = exceptUserId ? { NOT: { id: exceptUserId } } : {};
  if (data.phone && (await prisma.user.findFirst({ where: { phone: data.phone, ...notMe }, select: { id: true } }))) {
    errors.phone = t("phoneTaken");
  }
  if (data.email && (await prisma.user.findFirst({ where: { email: data.email, ...notMe }, select: { id: true } }))) {
    errors.email = t("emailTaken");
  }
  return errors;
}

const isUniqueClash = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/** Another owner who can still log in, besides `userId`? */
async function hasOtherActiveOwner(ctx: AppContext, userId: string): Promise<boolean> {
  const count = await ctx.db.user.count({ where: { role: "OWNER", isActive: true, NOT: { id: userId } } });
  return count > 0;
}

// ── Add ──

export async function createUserAction(
  _previous: FormState<LoginShare>,
  formData: FormData,
): Promise<FormState<LoginShare>> {
  const te = await getTranslations("errors");
  const ctx = await getActionContext("users.manage");
  if (!ctx) return errorState(te("noPermission"));

  const raw = readForm(formData, USER_FIELDS);
  const parsed = userSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const data = parsed.data;
  const taken = await loginTakenErrors(data);
  if (Object.keys(taken).length > 0) return errorState(te("formHasErrors"), { fieldErrors: taken, values: raw });

  const { db, user } = ctx;
  const password = generateTempPassword();
  const passwordHash = await hashPassword(password);
  try {
    await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { ...data, companyId: user.companyId, passwordHash, mustChangePassword: true },
      });
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "user",
        entityId: created.id,
        entityLabel: created.name,
        action: "create",
        meta: { role: created.role },
      });
    });
  } catch (error) {
    if (!isUniqueClash(error)) throw error;
    // Someone saved the same phone or email a moment ago.
    return errorState(te("formHasErrors"), { fieldErrors: await loginTakenErrors(data), values: raw });
  }

  refresh();
  return { status: "success", data: await loginShare(data, user.companyName, password) };
}

// ── Edit ──

export async function updateUserAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const tu = await getTranslations("users.errors");
  const ctx = await getActionContext("users.manage");
  if (!ctx) return errorState(te("noPermission"));

  const id = String(formData.get("id") ?? "");
  const raw = readForm(formData, USER_FIELDS);
  const parsed = userSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const data = parsed.data;
  const { db, user } = ctx;

  const target = await db.user.findUnique({ where: { id } });
  if (!target) return errorState(tu("notFound"));

  const fieldErrors = await loginTakenErrors(data, target.id);
  if (data.role !== target.role) {
    if (target.id === user.id) fieldErrors.role = tu("selfRole");
    else if (target.role === "OWNER" && target.isActive && !(await hasOtherActiveOwner(ctx, target.id))) {
      fieldErrors.role = tu("lastOwner");
    }
  }
  if (Object.keys(fieldErrors).length > 0) return errorState(te("formHasErrors"), { fieldErrors, values: raw });

  try {
    await db.$transaction(async (tx) => {
      const changes = diffFields(target, data, USER_FIELDS);
      if (!changes) return;
      await tx.user.update({ where: { id: target.id }, data });
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "user",
        entityId: target.id,
        entityLabel: data.name,
        action: "update",
        changes,
      });
    });
  } catch (error) {
    if (!isUniqueClash(error)) throw error;
    return errorState(te("formHasErrors"), { fieldErrors: await loginTakenErrors(data, target.id), values: raw });
  }

  // Changing your own screen language switches the app at once.
  if (target.id === user.id && data.language !== target.language) {
    await setLocaleCookie(languageToLocale(data.language));
  }

  refresh();
  const t = await getTranslations("common");
  return { status: "success", message: t("saved") };
}

// ── Reset password ──

export async function resetPasswordAction(userId: string): Promise<FormState<LoginShare>> {
  const te = await getTranslations("errors");
  const tu = await getTranslations("users.errors");
  const ctx = await getActionContext("users.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return errorState(tu("notFound"));
  if (target.id === user.id) return errorState(tu("selfReset"));

  const password = generateTempPassword();
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    // A new sessionVersion logs them out on every device.
    await tx.user.update({
      where: { id: target.id },
      data: { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 } },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "user",
      entityId: target.id,
      entityLabel: target.name,
      action: "password_reset",
    });
  });

  refresh();
  return { status: "success", data: await loginShare(target, user.companyName, password) };
}

// ── Turn login off / on ──

export async function setUserActiveAction(userId: string, active: boolean): Promise<FormState> {
  const te = await getTranslations("errors");
  const tu = await getTranslations("users");
  const ctx = await getActionContext("users.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return errorState(tu("errors.notFound"));
  if (target.isActive === active) {
    return { status: "success", message: active ? tu("activated", { name: target.name }) : tu("deactivated", { name: target.name }) };
  }
  if (!active) {
    if (target.id === user.id) return errorState(tu("errors.selfDeactivate"));
    if (target.role === "OWNER" && !(await hasOtherActiveOwner(ctx, target.id))) {
      return errorState(tu("errors.lastOwner"));
    }
  }

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: active ? { isActive: true } : { isActive: false, sessionVersion: { increment: 1 } },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "user",
      entityId: target.id,
      entityLabel: target.name,
      action: active ? "activate" : "deactivate",
    });
  });

  refresh();
  return {
    status: "success",
    message: active ? tu("activated", { name: target.name }) : tu("deactivated", { name: target.name }),
  };
}
