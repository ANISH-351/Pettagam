import { describe, expect, it } from "vitest";
import { parseSubject, subjectHref, subjectOf, subjectValue } from "./subject";

const customer = { id: "c1", name: "Annai", city: "Tiruppur", phone: "+919000001001", whatsappPhone: null, deletedAt: null };
const enquiry = { id: "e1", name: "Karthik", phone: "+919000002001", requirement: "500 polos", deletedAt: null, customer: null };

describe("who a follow-up is about", () => {
  it("reads the form's value and refuses anything else", () => {
    expect(parseSubject(subjectValue({ kind: "customer", id: "cmy1-x_9" }))).toEqual({ kind: "customer", id: "cmy1-x_9" });
    expect(parseSubject("enquiry:e1")).toEqual({ kind: "enquiry", id: "e1" });
    for (const bad of ["", "customer:", "invoice:1", "quotation:", "customer:a b", "customer:1/../2", "xcustomer:1"]) {
      expect(parseSubject(bad)).toBeNull();
    }
  });

  it("is the enquiry when there is one, with its own name and number", () => {
    const subject = subjectOf({ customer: null, enquiry: { ...enquiry, customer }, quotation: null })!;
    expect(subject).toMatchObject({ kind: "enquiry", name: "Karthik", city: "Tiruppur", requirement: "500 polos" });
    expect(subject.contact.phone).toBe("+919000002001");
    expect(subjectHref(subject)).toBe("/enquiries/e1");
  });

  it("is the quotation when there is one, under the customer's name", () => {
    const subject = subjectOf({ customer, enquiry: null, quotation: { id: "q1", number: "QT-2627-0001" } })!;
    expect(subject).toMatchObject({ kind: "quotation", id: "q1", name: "Annai", number: "QT-2627-0001" });
    expect(subject.links).toEqual({ customerId: "c1", enquiryId: null, quotationId: "q1" });
    expect(subjectHref(subject)).toBe("/quotes/q1");
    expect(subjectOf({ customer, enquiry: null, quotation: null })).toMatchObject({ kind: "customer", number: null });
  });

  it("is hidden with its own customer or enquiry only", () => {
    const deletedAt = new Date();
    expect(subjectOf({ customer: { ...customer, deletedAt }, enquiry: null, quotation: null })!.deleted).toBe(true);
    // An enquiry stays in its list when its customer is deleted, and so does its follow-up.
    expect(subjectOf({ customer: null, enquiry: { ...enquiry, customer: { ...customer, deletedAt } }, quotation: null })!.deleted).toBe(false);
    expect(subjectOf({ customer: null, enquiry: null, quotation: null })).toBeNull();
  });
});
