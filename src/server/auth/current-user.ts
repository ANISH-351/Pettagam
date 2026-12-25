import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Language, Role } from "@/generated/prisma/enums";
import { can, type Permission } from "@/lib/permissions";
import { prisma } from "../db";
import { createScopedClient, type ScopedDb } from "../tenant";
import { readSession } from "./session";

export type CurrentUser = {
  id: string;
  companyId: string;
  companyName: string;
  name: string;
  role: Role;
  language: Language;
  phone: string | null;
  email: string | null;
  mustChangePassword: boolean;
  sessionVersion: number;
};

export type AppContext = { user: CurrentUser; db: ScopedDb };

/**
 * The logged-in user, read fresh from the database on every request (one indexed query), so a
 * deactivated user or a reset password takes effect at once. Null when not logged in.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      companyId: true,
      name: true,
      role: true,
      language: true,
      phone: true,
      email: true,
      isActive: true,
      mustChangePassword: true,
      sessionVersion: true,
      company: { select: { name: true } },
    },
  });
  if (!user || !user.isActive || user.sessionVersion !== session.v) return null;

  return {
    id: user.id,
    companyId: user.companyId,
    companyName: user.company.name,
    name: user.name,
    role: user.role,
    language: user.language,
    phone: user.phone,
    email: user.email,
    mustChangePassword: user.mustChangePassword,
    sessionVersion: user.sessionVersion,
  };
});

/** Sends logged-out people to /login and people with a temporary password to /change-password. */
export async function requireUser(options?: { allowPasswordChange?: boolean }): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !options?.allowPasswordChange) redirect("/change-password");
  return user;
}

/** The user plus a database client that only sees their company's rows. */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const user = await requireUser();
  return { user, db: createScopedClient(user.companyId) };
});

/**
 * For Server Actions: the context when the user may do `permission`, null when they may not
 * (the action then answers "no permission"). Logged-out users are sent to /login.
 */
export async function getActionContext(permission?: Permission): Promise<AppContext | null> {
  const ctx = await getAppContext();
  if (permission && !can(ctx.user.role, permission)) return null;
  return ctx;
}
