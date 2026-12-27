import "server-only";
import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Prisma } from "@/generated/prisma/client";
import type { FormState } from "@/lib/forms";

// Every form makes up a key when it is opened (useFormAction) and sends it as `once`. The ID of what it creates
// follows from it. So a double tap, or a form sent again because the answer got lost on a bad connection, finds
// what is there already, instead of making a second one with the next number.

const KEY = /^[\w-]{16,64}$/;

/** The ID for what this form creates; undefined (the database gives one) when the form sent no key. */
export function onceId({ companyId, id }: { companyId: string; id: string }, formData: FormData): string | undefined {
  const once = formData.get("once");
  if (typeof once !== "string" || !KEY.test(once)) return undefined;
  return `r${createHash("sha256").update(`${companyId}:${id}:${once}`).digest("hex").slice(0, 24)}`;
}

/** Somebody else has this ID, number or mobile already: also the same form twice at the same moment. */
export const isTaken = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/**
 * The answer when a form comes again after it was saved. What it says now may be different from what was saved
 * then, so the person is asked to look.
 */
export async function savedAlready<D>(number: string | null, data?: D): Promise<FormState<D>> {
  const t = await getTranslations("connection");
  refresh();
  return { status: "success", message: number ? t("savedAlready", { number }) : t("savedAlreadyNoNumber"), data };
}
