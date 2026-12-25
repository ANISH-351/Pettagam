import "server-only";
import type { Language } from "@/generated/prisma/enums";
import { getSeller } from "@/features/documents/seller";
import { person } from "@/features/documents/save";
import type { AppContext } from "@/server/auth/current-user";
import { openLink } from "@/server/public-links";
import { MESSAGE_MAX, sendWhatsApp } from "@/server/whatsapp/send";
import { giveInvoice } from "./give";
import { invoiceLabel } from "./label";
import { getInvoice } from "./queries";

/** Why an invoice wasn't sent or printed; the texts are in messages `invoices.problems`. */
export const SEND_PROBLEMS = [
  "notFound",
  "noPermission",
  "customerDeleted",
  "changedMeanwhile",
  "isCancelled",
  "noMobile",
  "noMessage",
] as const;
export type SendProblem = (typeof SEND_PROBLEMS)[number];

/** Sends an invoice, or sends it once more. Returns the address that opens WhatsApp with the message. */
export async function sendInvoice(
  ctx: AppContext,
  input: { id: string; stamp: string; language: Language; message: string },
): Promise<{ problem: SendProblem } | { whatsappUrl: string }> {
  const { db, user } = ctx;
  const [invoice, seller] = await Promise.all([getInvoice(db, input.id), getSeller(db, user.companyId)]);
  if (invoice?.kind !== "TAX_INVOICE") return { problem: "notFound" };
  const { customer } = invoice;
  if (invoice.status === "CANCELLED") return { problem: "isCancelled" };
  if (customer.deletedAt) return { problem: "customerDeleted" };
  const to = customer.whatsappPhone ?? customer.phone;
  if (!to) return { problem: "noMobile" };
  const text = input.message.trim().slice(0, MESSAGE_MAX);
  if (!text) return { problem: "noMessage" };

  return db.$transaction(async (tx) => {
    if (!(await giveInvoice(tx, ctx, invoice, seller, input.stamp, "whatsapp"))) return { problem: "changedMeanwhile" as const };
    await openLink(tx, { kind: "invoice", id: invoice.id }, { ...person(ctx), language: input.language });
    const whatsappUrl = await sendWhatsApp(
      tx,
      { to, text },
      { ...person(ctx), entityType: "invoice", entityId: invoice.id, entityLabel: invoiceLabel(invoice) },
    );
    return { whatsappUrl };
  });
}
