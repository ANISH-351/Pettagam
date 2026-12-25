import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { publicInvoice } from "@/features/invoices/public";
import { publicStatement } from "@/features/money/statement";
import { publicQuotation } from "@/features/quotations/public";
import { findLink } from "@/server/public-links";

/** What a buyer's link shows: a quotation, an invoice, or all open bills. Null when the link doesn't work. */
export const publicDocument = cache(async (token: string) => {
  await io(); // "valid until" and "to pay by" are compared with today on every visit, never in a kept page
  const link = await findLink(token);
  if (!link) return null;
  if (link.subject.kind === "quotation") {
    const found = await publicQuotation(link);
    return found && { kind: "quotation" as const, link, ...found };
  }
  if (link.subject.kind === "statement") {
    const found = await publicStatement(link);
    return found && { kind: "statement" as const, link, ...found };
  }
  const found = await publicInvoice(link);
  return found && { kind: "invoice" as const, link, ...found };
});
