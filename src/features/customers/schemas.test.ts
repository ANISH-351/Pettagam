import { describe, expect, it } from "vitest";
import { fieldErrorsOf } from "@/lib/validation";
import { CUSTOMER_FIELDS, creditSchema, customerDetailsSchema, customerSchema, splitTags } from "./schemas";

const form = (values: Partial<Record<(typeof CUSTOMER_FIELDS)[number], string>> = {}) => ({
  ...Object.fromEntries(CUSTOMER_FIELDS.map((field) => [field, ""])),
  name: "Annai Garments",
  stateCode: "33",
  ...values,
});
const errorsOf = (values: Parameters<typeof form>[0]) => {
  const result = customerSchema.safeParse(form(values));
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("customerSchema", () => {
  it("needs only a name and a state; the rest becomes null", () => {
    expect(customerSchema.parse(form())).toEqual({
      name: "Annai Garments",
      phone: null,
      contactPerson: null,
      whatsappPhone: null,
      email: null,
      gstin: null,
      address: null,
      city: null,
      pincode: null,
      stateCode: "33",
      creditLimit: null,
      creditDays: null,
      tags: [],
      notes: null,
    });
    expect(errorsOf({ name: "  " })).toEqual({ name: "required" });
  });

  it("takes the state from the GSTIN", () => {
    expect(customerSchema.parse(form({ gstin: "29aagck1234m1zb" }))).toMatchObject({ gstin: "29AAGCK1234M1ZB", stateCode: "29" });
  });

  it("doesn't store a WhatsApp number that is the same as the mobile", () => {
    expect(customerSchema.parse(form({ phone: "98431 22345", whatsappPhone: "+919843122345" }))).toMatchObject({
      phone: "+919843122345",
      whatsappPhone: null,
    });
    expect(customerSchema.parse(form({ whatsappPhone: "9843122345" })).whatsappPhone).toBe("+919843122345");
  });

  it("reads credit terms, and tells an empty limit from zero", () => {
    const data = customerSchema.parse(form({ creditLimit: "₹ 2,00,000.50", creditDays: "0" }));
    expect(data.creditLimit?.toFixed(2)).toBe("200000.50");
    expect(data.creditDays).toBe(0);
    expect(errorsOf({ creditLimit: "-5", creditDays: "400" })).toEqual({
      creditLimit: "invalidAmount",
      creditDays: 'numberRange|{"min":0,"max":365}',
    });
  });

  it("limits tags", () => {
    expect(errorsOf({ tags: "a,b,c,d,e,f" })).toEqual({ tags: 'tooManyTags|{"max":5}' });
    expect(errorsOf({ tags: "x".repeat(41) })).toEqual({ tags: 'tagTooLong|{"max":40}' });
  });

  it("gives Sales no credit fields, and Accounts nothing else", () => {
    expect(customerDetailsSchema.parse(form({ creditLimit: "5000" }))).not.toHaveProperty("creditLimit");
    expect(Object.keys(creditSchema.parse(form({ creditLimit: "5000" })))).toEqual(["creditLimit", "creditDays"]);
  });
});

it("splits tags, ignoring capitals and extra spaces", () => {
  expect(splitTags(" Wholesale, wholesale ,Erode   market,, ")).toEqual(["Wholesale", "Erode market"]);
});
