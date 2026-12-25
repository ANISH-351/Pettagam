import "server-only";
import type { ScopedDb } from "@/server/tenant";
import { sellerSelect, type Seller } from "./document";

/** Our own company, as it stands on a document. */
export async function getSeller(db: Pick<ScopedDb, "company">, companyId: string): Promise<Seller> {
  return db.company.findUniqueOrThrow({ where: { id: companyId }, select: sellerSelect });
}
