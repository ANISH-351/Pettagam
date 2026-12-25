import { z } from "zod";
import {
  err,
  optionalAmount,
  optionalEmail,
  optionalGstin,
  optionalPhone,
  optionalPincode,
  optionalText,
  optionalWholeNumber,
  requiredText,
  stateCode,
} from "@/lib/validation";

export const MAX_TAGS = 5;
export const TAG_MAX_LENGTH = 40;

/** Every field of the customer form, in form order. `tags` is one comma-separated text. */
export const CUSTOMER_FIELDS = [
  "name",
  "phone",
  "contactPerson",
  "whatsappPhone",
  "email",
  "gstin",
  "address",
  "city",
  "pincode",
  "stateCode",
  "creditLimit",
  "creditDays",
  "tags",
  "notes",
] as const;
export type CustomerField = (typeof CUSTOMER_FIELDS)[number];

/** Owner and Accounts set these two; Accounts can change nothing else (plans/02-customers.md, default 4). */
export const CREDIT_FIELDS = ["creditLimit", "creditDays"] as const satisfies readonly CustomerField[];

/** The columns of the Customer table that the form writes (everything but the tags). */
export const CUSTOMER_COLUMNS = CUSTOMER_FIELDS.filter((field) => field !== "tags") as Exclude<
  CustomerField,
  "tags"
>[];

/** "Wholesale, export,  Erode" → ["Wholesale", "export", "Erode"]: trimmed, single spaces, no repeats (case ignored). */
export function splitTags(text: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of text.split(",")) {
    const tag = part.replace(/\s+/g, " ").trim();
    const key = tag.toLocaleLowerCase("en-IN");
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

const tags = z.string().transform((value, ctx) => {
  const list = splitTags(value);
  if (list.length > MAX_TAGS) {
    ctx.addIssue({ code: "custom", message: err("tooManyTags", { max: MAX_TAGS }) });
    return z.NEVER;
  }
  if (list.some((tag) => tag.length > TAG_MAX_LENGTH)) {
    ctx.addIssue({ code: "custom", message: err("tagTooLong", { max: TAG_MAX_LENGTH }) });
    return z.NEVER;
  }
  return list;
});

const detailsShape = {
  name: requiredText(120),
  phone: optionalPhone,
  contactPerson: optionalText(100),
  whatsappPhone: optionalPhone,
  email: optionalEmail,
  gstin: optionalGstin,
  address: optionalText(500),
  city: optionalText(80),
  pincode: optionalPincode,
  stateCode,
  tags,
  notes: optionalText(1000),
};

const creditShape = {
  creditLimit: optionalAmount,
  creditDays: optionalWholeNumber(0, 365),
};

/**
 * The GSTIN says which state the customer is registered in, so it wins over the picker.
 * A WhatsApp number equal to the mobile number is not stored twice.
 */
function settle<T extends { gstin: string | null; stateCode: string; phone: string | null; whatsappPhone: string | null }>(
  data: T,
): T {
  return {
    ...data,
    stateCode: data.gstin ? data.gstin.slice(0, 2) : data.stateCode,
    whatsappPhone: data.whatsappPhone && data.whatsappPhone !== data.phone ? data.whatsappPhone : null,
  };
}

/** Everything, for the Owner. */
export const customerSchema = z.object({ ...detailsShape, ...creditShape }).transform(settle);
/** Everything but credit terms, for Sales. */
export const customerDetailsSchema = z.object(detailsShape).transform(settle);
/** Credit terms only, for Accounts. */
export const creditSchema = z.object(creditShape);

/** Only what a quotation needs, when a customer is added together with it (plans/06-quotations.md, default 2). */
export const quickCustomerSchema = z
  .object({ name: detailsShape.name, phone: optionalPhone, gstin: optionalGstin, stateCode })
  .transform((data) => ({ ...data, stateCode: data.gstin ? data.gstin.slice(0, 2) : data.stateCode }));

export type CustomerInput = z.output<typeof customerSchema>;
export type CustomerDetailsInput = z.output<typeof customerDetailsSchema>;
export type CreditInput = z.output<typeof creditSchema>;
