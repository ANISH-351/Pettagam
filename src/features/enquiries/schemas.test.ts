import { describe, expect, it } from "vitest";
import { fieldErrorsOf } from "@/lib/validation";
import { enquirySchema, lostSchema } from "./schemas";

const errorsOf = (schema: typeof enquirySchema | typeof lostSchema, values: unknown) => {
  const result = schema.safeParse(values);
  return result.success ? {} : fieldErrorsOf(result.error);
};

describe("enquirySchema", () => {
  const typed = { name: " Kumar Textiles ", phone: "98765 43210", requirement: "500 polos\r\n3 colours", source: "PHONE" };

  it("cleans up what was typed", () => {
    expect(enquirySchema.parse(typed)).toEqual({
      name: "Kumar Textiles",
      phone: "+919876543210",
      requirement: "500 polos\n3 colours",
      source: "PHONE",
    });
  });

  it("needs only the name and the source", () => {
    expect(enquirySchema.parse({ name: "Walk-in", phone: "", requirement: " ", source: "WALK_IN" })).toEqual({
      name: "Walk-in",
      phone: null,
      requirement: null,
      source: "WALK_IN",
    });
    expect(errorsOf(enquirySchema, { name: " ", phone: "", requirement: "", source: "" })).toEqual({
      name: "required",
      source: "invalidChoice",
    });
  });

  it("refuses a landline or half a number, and an unknown source", () => {
    expect(errorsOf(enquirySchema, { ...typed, phone: "0421 2345678" })).toEqual({ phone: "invalidPhone" });
    expect(errorsOf(enquirySchema, { ...typed, phone: "98765" })).toEqual({ phone: "invalidPhone" });
    expect(errorsOf(enquirySchema, { ...typed, source: "FACEBOOK" })).toEqual({ source: "invalidChoice" });
  });
});

describe("lostSchema", () => {
  it("always needs a reason; the note is optional", () => {
    expect(errorsOf(lostSchema, { lostReason: "", lostNote: "too costly" })).toEqual({ lostReason: "invalidChoice" });
    expect(lostSchema.parse({ lostReason: "NO_REPLY", lostNote: "" })).toEqual({ lostReason: "NO_REPLY", lostNote: null });
  });
});
