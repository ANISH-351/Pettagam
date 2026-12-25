import { describe, expect, it } from "vitest";
import { contactOf } from "./contact";

const customer = { phone: "+919000001001", whatsappPhone: "+919000009999", deletedAt: null };

describe("contactOf", () => {
  it("uses the number that was noted", () => {
    expect(contactOf({ phone: "+919876543210", customer: null })).toEqual({ phone: "+919876543210", whatsappPhone: null });
    expect(contactOf({ phone: null, customer: null })).toEqual({ phone: null, whatsappPhone: null });
  });

  it("takes the customer's WhatsApp number when it is their mobile, or none was noted", () => {
    const numbers = { phone: customer.phone, whatsappPhone: customer.whatsappPhone };
    expect(contactOf({ phone: customer.phone, customer })).toEqual(numbers);
    expect(contactOf({ phone: null, customer })).toEqual(numbers);
  });

  it("keeps another mobile, and ignores a deleted customer", () => {
    expect(contactOf({ phone: "+919876543210", customer })).toEqual({ phone: "+919876543210", whatsappPhone: null });
    expect(contactOf({ phone: null, customer: { ...customer, deletedAt: new Date() } })).toEqual({
      phone: null,
      whatsappPhone: null,
    });
  });
});
