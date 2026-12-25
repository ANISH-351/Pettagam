import "server-only";
import { person } from "@/features/documents/save";
import type { Seller } from "@/features/documents/document";
import { logActivity } from "@/server/activity-log";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedTx } from "@/server/tenant";
import { sellerToKeep } from "./document";
import { invoiceLabel } from "./label";
import type { InvoiceDetail } from "./queries";

export type GivenBy = "print" | "pdf" | "mark" | "whatsapp";

/**
 * The buyer gets the invoice now: from here on it can't be changed, and our own details stay on it as they
 * are today (plans/08-invoices.md, Q1). `stamp` is the invoice the person saw; false when it is another
 * one by now, or cancelled. Giving it once more is fine.
 */
export async function giveInvoice(
  tx: ScopedTx,
  ctx: AppContext,
  invoice: InvoiceDetail,
  seller: Seller,
  stamp: string,
  by: GivenBy,
): Promise<boolean> {
  if (invoice.givenAt) return true;
  if (invoice.updatedAt.toISOString() !== stamp) return false;
  const { count } = await tx.invoice.updateMany({
    where: { id: invoice.id, kind: "TAX_INVOICE", status: "ISSUED", givenAt: null, updatedAt: invoice.updatedAt },
    data: { givenAt: new Date(), seller: sellerToKeep(seller) },
  });
  if (count === 0) return false;
  // Sending on WhatsApp writes an entry of its own.
  if (by !== "whatsapp") {
    await logActivity(tx, {
      ...person(ctx),
      entityType: "invoice",
      entityId: invoice.id,
      entityLabel: invoiceLabel(invoice),
      action: "given",
      meta: { by },
    });
  }
  return true;
}
