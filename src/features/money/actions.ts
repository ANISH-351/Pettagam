"use server";

import { getTranslations } from "next-intl/server";
import { refresh } from "next/cache";
import { person } from "@/features/documents/save";
import type { FormState } from "@/lib/forms";
import { todayIST } from "@/lib/dates";
import { logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { closeLinks } from "@/server/public-links";
import { duesOf } from "./queries";

/** What a customer owes, for the line under them in a quotation or an order (default 26). Not for the Supervisor. */
export async function customerDuesAction(customerId: string): Promise<{ total: string; overdue: string; days: number } | null> {
  const ctx = await getActionContext("customers.viewOutstanding");
  if (!ctx) return null;
  const dues = (await duesOf(ctx.db, [String(customerId)], todayIST())).get(String(customerId));
  return dues ? { total: dues.total.toFixed(2), overdue: dues.overdue.toFixed(2), days: dues.daysOverdue } : null;
}

/** The page with all open bills can't be opened any more, until the next reminder. */
export async function switchOffStatementAction(customerId: string): Promise<FormState> {
  const ctx = await getActionContext("payments.manage");
  if (!ctx) return { status: "error", message: (await getTranslations("errors"))("noPermission") };
  const customer = await ctx.db.customer.findUnique({ where: { id: String(customerId) }, select: { id: true, name: true } });
  if (!customer) return { status: "error", message: (await getTranslations("customers"))("notFound") };
  await ctx.db.$transaction(async (tx) => {
    if ((await closeLinks(tx, { kind: "statement", id: customer.id })) === 0) return;
    await logActivity(tx, { ...person(ctx), entityType: "customer", entityId: customer.id, entityLabel: customer.name, action: "link_off" });
  });
  refresh();
  return { status: "success", message: (await getTranslations("sending"))("linkOffDone") };
}
