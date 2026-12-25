import "server-only";
import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { decodeError, fieldErrorsOf, type ErrorKey } from "@/lib/validation";

/** Turns zod's error keys into messages in the user's language. */
export async function translatedFieldErrors(error: z.ZodError): Promise<Record<string, string>> {
  return translatedErrors(fieldErrorsOf(error));
}

/** The same for errors already sorted by field (still as keys, see err()). */
export async function translatedErrors(errors: Record<string, string>): Promise<Record<string, string>> {
  const t = await getTranslations("errors");
  const out: Record<string, string> = {};
  for (const [field, coded] of Object.entries(errors)) {
    const { key, params } = decodeError(coded);
    out[field] = t.has(key as ErrorKey) ? t(key as ErrorKey, params) : t("generic");
  }
  return out;
}
