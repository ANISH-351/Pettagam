import "server-only";
import { logActivity } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";

/**
 * Links an enquiry to a customer, once: false when it is gone or already has a customer (someone
 * else was faster, or a double tap). The caller has checked that the customer is the company's own.
 */
export async function linkEnquiry(
  tx: ScopedTx,
  input: { companyId: string; userId: string; enquiryId: string; customer: { id: string; name: string } },
): Promise<boolean> {
  const enquiry = await tx.enquiry.findUnique({ where: { id: input.enquiryId }, select: { id: true, name: true } });
  if (!enquiry) return false;
  const { count } = await tx.enquiry.updateMany({
    where: { id: enquiry.id, customerId: null, deletedAt: null },
    data: { customerId: input.customer.id },
  });
  if (count === 0) return false;
  await logActivity(tx, {
    companyId: input.companyId,
    userId: input.userId,
    entityType: "enquiry",
    entityId: enquiry.id,
    entityLabel: enquiry.name,
    action: "update",
    changes: { customer: [null, input.customer.name] },
  });
  return true;
}
