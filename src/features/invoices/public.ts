import "server-only";
import { getSeller } from "@/features/documents/seller";
import type { OpenLink } from "@/server/public-links";
import { createScopedClient } from "@/server/tenant";
import { getInvoice } from "./queries";

/** What a buyer's link shows: the invoice as they were given it. */
export async function publicInvoice(link: OpenLink) {
  const db = createScopedClient(link.companyId);
  const [invoice, seller] = await Promise.all([getInvoice(db, link.subject.id), getSeller(db, link.companyId)]);
  return invoice?.givenAt ? { invoice, seller } : null;
}
