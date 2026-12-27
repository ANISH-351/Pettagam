import { z } from "zod";
import type en from "../../messages/en.json";
import { cleanGstin, isValidGstin } from "./gstin";
import { parseAmount, type Dec } from "./money";
import { normalizeIndianMobile } from "./phone";
import { isStateCode } from "./states";

// In the browser zod would first try out whether it may build code from text. Our protection header
// (next.config.ts) forbids that, and every try is reported as blocked.
if (typeof window !== "undefined") z.config({ jitless: true });

// zod schemas report errors as translation keys from the "errors" section of messages/*.json,
// optionally with parameters: "numberRange|{"min":0,"max":365}". The server translates them
// into the user's language before sending them back to the form.

export type ErrorKey = keyof (typeof en)["errors"];

export function err(key: ErrorKey, params?: Record<string, string | number>): string {
  return params ? `${key}|${JSON.stringify(params)}` : key;
}

export function decodeError(coded: string): { key: string; params?: Record<string, string | number> } {
  const bar = coded.indexOf("|");
  if (bar === -1) return { key: coded };
  return { key: coded.slice(0, bar), params: JSON.parse(coded.slice(bar + 1)) };
}

// Browsers send a textarea's line breaks as "\r\n". Store "\n" only, so an unchanged text compares
// equal to what is saved (no false "changed" entries in the activity log) and length limits count
// each line break once, as the textarea's maxLength does.
const unixNewlines = (value: string) => value.replace(/\r\n?/g, "\n");

export const requiredText = (max = 191) =>
  z
    .string()
    .overwrite(unixNewlines)
    .trim()
    .min(1, { error: err("required") })
    .max(max, { error: err("tooLong") });

/** Empty → null. */
export const optionalText = (max = 191) =>
  z
    .string()
    .overwrite(unixNewlines)
    .trim()
    .max(max, { error: err("tooLong") })
    .transform((value) => (value === "" ? null : value));

/** Indian mobile, stored as +91XXXXXXXXXX. Empty → null. */
export const optionalPhone = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const phone = normalizeIndianMobile(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: err("invalidPhone") });
      return z.NEVER;
    }
    return phone;
  });

export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(191, { error: err("tooLong") })
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!z.email().safeParse(value).success) {
      ctx.addIssue({ code: "custom", message: err("invalidEmail") });
      return z.NEVER;
    }
    return value;
  });

/** Upper-cased, spaces removed, checksum checked. Empty → null. */
export const optionalGstin = z.string().transform((value, ctx) => {
  const gstin = cleanGstin(value);
  if (gstin === "") return null;
  if (!isValidGstin(gstin)) {
    ctx.addIssue({ code: "custom", message: err("invalidGstin") });
    return z.NEVER;
  }
  return gstin;
});

export const optionalPincode = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!/^[1-9]\d{5}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: err("invalidPincode") });
      return z.NEVER;
    }
    return value;
  });

export const stateCode = z.string().refine(isStateCode, { error: err("invalidState") });

/** A whole number typed into a field, between min and max. */
export const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (!/^\d+$/.test(value)) {
        ctx.addIssue({ code: "custom", message: err("wholeNumber") });
        return z.NEVER;
      }
      const n = Number(value);
      if (n < min || n > max) {
        ctx.addIssue({ code: "custom", message: err("numberRange", { min, max }) });
        return z.NEVER;
      }
      return n;
    });

/** Like wholeNumber, but an empty field is allowed (→ null). */
export const optionalWholeNumber = (min: number, max: number) =>
  z.string().transform((value, ctx) => {
    if (value.trim() === "") return null;
    const result = wholeNumber(min, max).safeParse(value);
    if (!result.success) {
      for (const issue of result.error.issues) ctx.addIssue({ code: "custom", message: issue.message });
      return z.NEVER;
    }
    return result.data;
  });

/** The largest amount a Decimal(14,2) column holds. */
const MAX_AMOUNT = "999999999999.99";

/** An amount typed by a person ("1,23,456.50", "₹ 500"), as a Decimal. Empty → null. */
export const optionalAmount = z.string().transform((value, ctx): Dec | null => {
  if (value.trim() === "") return null;
  const amount = parseAmount(value);
  if (!amount) {
    ctx.addIssue({ code: "custom", message: err("invalidAmount") });
    return z.NEVER;
  }
  if (amount.greaterThan(MAX_AMOUNT)) {
    ctx.addIssue({ code: "custom", message: err("amountTooLarge") });
    return z.NEVER;
  }
  return amount;
});

/** bcrypt reads at most 72 bytes; Tamil letters take 3 bytes each, so the limit is in bytes. */
export const newPassword = z
  .string()
  .min(8, { error: err("passwordTooShort") })
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: err("passwordTooLong"),
  });

export const oneOf = <T extends string>(values: readonly [T, ...T[]]) =>
  z.enum(values, { error: err("invalidChoice") });

/** The first error of each field, keyed by field name (still as translation keys). */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "_form");
    if (!(field in result)) result[field] = issue.message;
  }
  return result;
}
