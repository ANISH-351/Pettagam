type Numbers = { phone: string | null; whatsappPhone: string | null };

/**
 * The numbers behind an enquiry's Call and WhatsApp buttons: the number that was noted. A linked
 * customer fills in what is missing, and their WhatsApp number counts when the enquiry came from
 * their own mobile (not when someone else there called from another one).
 */
export function contactOf(enquiry: {
  phone: string | null;
  customer: (Numbers & { deletedAt: Date | null }) | null;
}): Numbers {
  const customer = enquiry.customer?.deletedAt ? null : enquiry.customer;
  if (customer && (!enquiry.phone || enquiry.phone === customer.phone)) {
    return { phone: customer.phone, whatsappPhone: customer.whatsappPhone };
  }
  return { phone: enquiry.phone, whatsappPhone: null };
}
