import { z } from "zod";
import { cleanPrefix, PREFIX_PATTERN } from "@/lib/numbering";
import {
  err,
  oneOf,
  optionalEmail,
  optionalGstin,
  optionalPhone,
  optionalPincode,
  optionalText,
  requiredText,
  stateCode,
  wholeNumber,
} from "@/lib/validation";

// ── Company ──
export const COMPANY_FIELDS = [
  "name",
  "address",
  "city",
  "pincode",
  "stateCode",
  "gstin",
  "phone",
  "email",
] as const;

export const companySchema = z
  .object({
    name: requiredText(120),
    address: optionalText(500),
    city: optionalText(80),
    pincode: optionalPincode,
    stateCode,
    gstin: optionalGstin,
    phone: optionalPhone,
    email: optionalEmail,
  })
  // The GSTIN says which state the business is registered in; it wins over the picker.
  .transform((data) => ({ ...data, stateCode: data.gstin ? data.gstin.slice(0, 2) : data.stateCode }));

// ── Bank & UPI ──
export const BANK_FIELDS = [
  "bankName",
  "bankAccountName",
  "bankAccountNumber",
  "bankIfsc",
  "bankBranch",
  "upiId",
  "upiPayeeName",
  "upiLinks",
] as const;

const optionalAccountNumber = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!/^\d{9,18}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: err("invalidAccountNumber") });
      return z.NEVER;
    }
    return value;
  });

const optionalIfsc = z
  .string()
  .transform((value) => value.replace(/\s/g, "").toUpperCase())
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: err("invalidIfsc") });
      return z.NEVER;
    }
    return value;
  });

const optionalUpiId = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (value.length > 100 || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: err("invalidUpi") });
      return z.NEVER;
    }
    return value;
  });

export const bankSchema = z
  .object({
    bankName: optionalText(100),
    bankAccountName: optionalText(120),
    bankAccountNumber: optionalAccountNumber,
    bankIfsc: optionalIfsc,
    bankBranch: optionalText(100),
    upiId: optionalUpiId,
    upiPayeeName: optionalText(100),
    upiLinks: z.string().transform((value) => value === "on"),
  })
  // "Pay by UPI" without a UPI ID leads nowhere.
  .transform((data) => ({ ...data, upiLinks: data.upiLinks && data.upiId !== null }));

// ── Numbers & terms ──
export const PREFIX_FIELDS = ["quotationPrefix", "orderPrefix", "invoicePrefix", "receiptPrefix"] as const;
export const NEXT_NUMBER_FIELDS = [
  "nextNumber_QUOTATION",
  "nextNumber_ORDER",
  "nextNumber_INVOICE",
  "nextNumber_RECEIPT",
] as const;
export const DOCUMENT_SETTING_FIELDS = [
  "defaultCreditDays",
  "quoteValidityDays",
  "followUpDays",
  "docLanguage",
  "roundOffTotals",
  "quotationTerms",
  "invoiceTerms",
] as const;
export const DOCUMENTS_FORM_FIELDS = [
  ...PREFIX_FIELDS,
  ...NEXT_NUMBER_FIELDS,
  ...DOCUMENT_SETTING_FIELDS,
] as const;

const prefix = z
  .string()
  .transform(cleanPrefix)
  .refine((value) => PREFIX_PATTERN.test(value), { error: err("invalidPrefix") });

/** "2, 5" → "2,5": up to 5 different days between 1 and 90, in order. Empty = no automatic follow-ups. */
export function parseFollowUpDays(input: string): string | null {
  const parts = input.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length > 5 || parts.some((part) => !/^\d{1,2}$/.test(part))) return null;
  const days = [...new Set(parts.map(Number))].sort((a, b) => a - b);
  if (days.some((day) => day < 1 || day > 90)) return null;
  return days.join(",");
}

export const documentsSchema = z
  .object({
    quotationPrefix: prefix,
    orderPrefix: prefix,
    invoicePrefix: prefix,
    receiptPrefix: prefix,
    nextNumber_QUOTATION: wholeNumber(1, 99999),
    nextNumber_ORDER: wholeNumber(1, 99999),
    nextNumber_INVOICE: wholeNumber(1, 99999),
    nextNumber_RECEIPT: wholeNumber(1, 99999),
    defaultCreditDays: wholeNumber(0, 365),
    quoteValidityDays: wholeNumber(1, 365),
    followUpDays: z.string().transform((value, ctx) => {
      const days = parseFollowUpDays(value);
      if (days === null) {
        ctx.addIssue({ code: "custom", message: err("invalidFollowUpDays") });
        return z.NEVER;
      }
      return days;
    }),
    docLanguage: oneOf(["EN", "TA"]),
    roundOffTotals: z.string().transform((value) => value === "on"),
    quotationTerms: optionalText(3000),
    invoiceTerms: optionalText(3000),
  })
  .superRefine((data, ctx) => {
    // Each document type needs its own prefix, or numbers like QT-2627-0001 could repeat.
    // Every prefix in a clash is marked, so the one the person just changed is marked too.
    const uses = new Map<string, number>();
    for (const field of PREFIX_FIELDS) uses.set(data[field], (uses.get(data[field]) ?? 0) + 1);
    for (const field of PREFIX_FIELDS) {
      if ((uses.get(data[field]) ?? 0) > 1) {
        ctx.addIssue({ code: "custom", path: [field], message: err("duplicatePrefix") });
      }
    }
  });
