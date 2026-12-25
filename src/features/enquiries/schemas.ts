import { z } from "zod";
import { oneOf, optionalPhone, optionalText, requiredText } from "@/lib/validation";
import { ENQUIRY_SOURCES, LOST_REASONS } from "./status";

export const NAME_MAX = 120;
export const REQUIREMENT_MAX = 2000;
export const LOST_NOTE_MAX = 500;

/** The columns the form writes, in form order. */
export const ENQUIRY_FIELDS = ["name", "phone", "requirement", "source"] as const;

/** Everything the form sends. `customerId` is the answer to "whose number is this?" (same-number.ts), or empty. */
export const ENQUIRY_FORM_FIELDS = [...ENQUIRY_FIELDS, "customerId", "assignedToId"] as const;
export type EnquiryFormField = (typeof ENQUIRY_FORM_FIELDS)[number];

export const enquirySchema = z.object({
  name: requiredText(NAME_MAX),
  phone: optionalPhone,
  requirement: optionalText(REQUIREMENT_MAX),
  source: oneOf(ENQUIRY_SOURCES),
});

export const LOST_FIELDS = ["lostReason", "lostNote"] as const;

export const lostSchema = z.object({
  lostReason: oneOf(LOST_REASONS),
  lostNote: optionalText(LOST_NOTE_MAX),
});
