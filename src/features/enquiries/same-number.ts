import type { EnquiryStatus } from "@/generated/prisma/enums";

// What the app knows about a mobile number when an enquiry is noted: whose it is, and whether
// someone already noted an enquiry from it. The server looks it up; the form shows it.

export type NumberOwner = { id: string; name: string; city: string | null; deleted: boolean };
export type OpenEnquiry = { id: string; name: string; status: EnquiryStatus; date: string; by: string | null };
export type SameNumber = {
  /** Customers with this mobile or WhatsApp number. */
  customers: NumberOwner[];
  /** Enquiries from this number that are still New or Quoted. */
  open: OpenEnquiry[];
};

export const NOBODY: SameNumber = { customers: [], open: [] };

/** The answer "Someone else" to "whose number is this?". */
export const NO_CUSTOMER = "none";

export type CustomerRef = { id: string; name: string };

/**
 * Which customer the enquiry belongs to: the one picked in the form, else the only customer with
 * this number. "ask" when several have it and none was picked. `known` is a customer the enquiry
 * belongs to whatever its number is (opened from their page, or linked before).
 */
export function resolveCustomer(choice: string, known: CustomerRef | null, same: SameNumber): CustomerRef | null | "ask" {
  if (choice === NO_CUSTOMER) return null;
  const owners = same.customers.filter((customer) => !customer.deleted);
  const picked = [...(known ? [known] : []), ...owners].find((customer) => customer.id === choice);
  if (picked) return { id: picked.id, name: picked.name };
  if (known) return { id: known.id, name: known.name };
  if (owners.length > 1) return "ask";
  return owners[0] ? { id: owners[0].id, name: owners[0].name } : null;
}
