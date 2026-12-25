import "server-only";
import { getSeller } from "@/features/documents/seller";
import type { OpenLink } from "@/server/public-links";
import { createScopedClient } from "@/server/tenant";
import { getQuotation } from "./queries";
import { newestSent } from "./versions";

/** What a buyer's link shows: the newest version that was sent (Q2). Null when there is none. */
export async function publicQuotation(link: OpenLink) {
  const db = createScopedClient(link.companyId);
  const [quotation, seller] = await Promise.all([getQuotation(db, link.subject.id), getSeller(db, link.companyId)]);
  const version = quotation && newestSent(quotation.versions);
  if (!quotation || !version) return null;
  /** The one before it that also went out: an older price the buyer may still have in mind. */
  const replaces = newestSent(quotation.versions.filter((one) => one.revision < version.revision));
  return { quotation, version, seller, replaces };
}
