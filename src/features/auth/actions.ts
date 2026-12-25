"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { isLocale, languageToLocale, localeToLanguage } from "@/i18n/config";
import { readForm, type FormState } from "@/lib/forms";
import { err, newPassword } from "@/lib/validation";
import { logActivity } from "@/server/activity-log";
import { getCurrentUser, requireUser } from "@/server/auth/current-user";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { checkLoginAllowed, clientIp, recordLoginAttempt } from "@/server/auth/rate-limit";
import { clearSession, writeSession } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { translatedFieldErrors } from "@/server/form-errors";
import { setLocaleCookie } from "@/server/locale";
import { normalizeLoginIdentifier, safeNextPath } from "./identifier";

/** `redirectTo` on success: the form then loads that page in full (see LoginForm). */
export type LoginState = { error?: string; identifier?: string; redirectTo?: string };

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const t = await getTranslations("auth.login.errors");
  const form = readForm(formData, ["identifier", "password", "next"]);
  const echo = { identifier: form.identifier };

  if (!form.identifier.trim() || !form.password) return { ...echo, error: t("missing") };

  const identifier = normalizeLoginIdentifier(form.identifier);
  if (!identifier) return { ...echo, error: t("wrong") };

  const ip = await clientIp();
  const gate = await checkLoginAllowed(identifier, ip);
  if (!gate.allowed) return { ...echo, error: t("tooMany", { minutes: gate.retryAfterMinutes }) };

  const user = await prisma.user.findUnique({
    where: identifier.startsWith("+") ? { phone: identifier } : { email: identifier },
  });
  // Always run bcrypt, even for an unknown login, so the reply time gives nothing away.
  const passwordOk = await verifyPassword(form.password, user?.passwordHash);
  if (!user || !passwordOk) {
    await recordLoginAttempt(identifier, ip, false);
    return { ...echo, error: t("wrong") };
  }
  if (!user.isActive) {
    await recordLoginAttempt(identifier, ip, false);
    return { ...echo, error: t("inactive") };
  }
  await recordLoginAttempt(identifier, ip, true);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "user",
      entityId: user.id,
      entityLabel: user.name,
      action: "login",
    });
  });

  await writeSession({ userId: user.id, v: user.sessionVersion, at: Date.now() });
  // The screen language is the person's saved one (set by the owner, changed with the toggle).
  // The login page's own toggle only changes the login page.
  await setLocaleCookie(languageToLocale(user.language));
  return { redirectTo: user.mustChangePassword ? "/change-password" : safeNextPath(form.next) };
}

/**
 * Ends the session. The caller then loads /login in full (useLogout), so nothing of this
 * person's screens stays in the browser. Logging out must work even if the log entry fails.
 */
export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser().catch(() => null);
  await clearSession();
  if (!user) return;
  try {
    await logActivity(prisma, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "user",
      entityId: user.id,
      entityLabel: user.name,
      action: "logout",
    });
  } catch (error) {
    console.error("Could not log the logout", error);
  }
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: err("required") }),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    error: err("passwordsDontMatch"),
  });

export async function changePasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser({ allowPasswordChange: true });
  const t = await getTranslations("auth.changePassword");

  const parsed = changePasswordSchema.safeParse(
    readForm(formData, ["currentPassword", "newPassword", "confirmPassword"]),
  );
  if (!parsed.success) {
    return { status: "error", fieldErrors: await translatedFieldErrors(parsed.error) };
  }
  const { currentPassword, newPassword: chosen } = parsed.data;

  const row = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(currentPassword, row.passwordHash))) {
    return { status: "error", fieldErrors: { currentPassword: t("errors.wrongCurrent") } };
  }
  if (chosen === currentPassword) {
    return { status: "error", fieldErrors: { newPassword: t("errors.sameAsOld") } };
  }

  const passwordHash = await hashPassword(chosen);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.user.update({
      where: { id: user.id },
      // A new sessionVersion logs this person out on their other devices.
      data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "user",
      entityId: user.id,
      entityLabel: user.name,
      action: "password_change",
    });
    return saved;
  });

  // Keep this device logged in with the new version.
  await writeSession({ userId: user.id, v: updated.sessionVersion, at: Date.now() });
  return { status: "success", message: t("success") };
}

/** The EN / தமிழ் toggle: saved in a cookie, and on the user when someone is logged in. */
export async function setLanguageAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  await setLocaleCookie(locale);
  const user = await getCurrentUser();
  if (user && user.language !== localeToLanguage(locale)) {
    await prisma.user.update({
      where: { id: user.id },
      data: { language: localeToLanguage(locale) },
    });
  }
  refresh();
}
