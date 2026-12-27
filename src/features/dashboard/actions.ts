"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { FormState } from "@/lib/forms";
import { logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";

/** The owner of a new company doesn't want to see the first steps any more. */
export async function hideSetupAction(): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return { status: "error", message: (await getTranslations("errors"))("noPermission") };
  const { db, user } = ctx;
  await db.$transaction(async (tx) => {
    const company = await tx.company.findUniqueOrThrow({ where: { id: user.companyId }, select: { name: true, setupHiddenAt: true } });
    if (company.setupHiddenAt) return;
    await tx.company.update({ where: { id: user.companyId }, data: { setupHiddenAt: new Date() } });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: company.name,
      action: "update",
      changes: { setupHidden: [false, true] },
    });
  });
  refresh();
  return { status: "success", message: (await getTranslations("home.setup"))("hidden") };
}
