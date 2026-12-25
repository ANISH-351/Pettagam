"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { Language } from "@/generated/prisma/enums";
import { readForm, type FormState } from "@/lib/forms";
import { logActivity, type Changes } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { TEMPLATE_KEYS, TEMPLATE_MAX, templateProblem, type MessageKey } from "./placeholders";
import { messageTexts } from "./queries";

const errorState = (message: string): FormState => ({ status: "error", message });

const LANGUAGES = ["EN", "TA"] as const satisfies readonly Language[];

/** Saves a message in both languages. A text equal to the one the app came with isn't kept as the company's own. */
export async function saveMessageAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const [ctx, te, t] = await Promise.all([
    getActionContext("settings.manage"),
    getTranslations("errors"),
    getTranslations("settings.messages"),
  ]);
  if (!ctx) return errorState(te("noPermission"));
  const key = formData.get("key");
  if (!isMessageKey(key)) return errorState(te("formHasErrors"));

  const values = readForm(formData, LANGUAGES);
  const texts = { EN: "", TA: "" };
  const fieldErrors: Record<string, string> = {};
  for (const language of LANGUAGES) {
    const text = values[language].replace(/\r\n?/g, "\n").trim();
    texts[language] = text;
    const problem = templateProblem(key, text);
    if (text === "") fieldErrors[language] = te("required");
    else if (text.length > TEMPLATE_MAX) fieldErrors[language] = te("tooLong");
    else if (problem?.kind === "unknown") fieldErrors[language] = t("unknown", { placeholder: problem.placeholder });
    else if (problem) fieldErrors[language] = t("noLink", { placeholder: "{link}" });
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: te("formHasErrors"), fieldErrors, values };
  }

  const { db, user } = ctx;
  const before = await messageTexts(db, key);
  const changes: Changes = {};
  for (const language of LANGUAGES) {
    if (before[language].text !== texts[language]) changes[`text_${language}`] = [before[language].text, texts[language]];
  }
  if (Object.keys(changes).length > 0) {
    await db.$transaction(async (tx) => {
      for (const language of LANGUAGES) {
        const body = texts[language];
        const own = { companyId: user.companyId, key, language };
        if (body === before[language].original) await tx.messageTemplate.deleteMany({ where: { key, language } });
        else {
          await tx.messageTemplate.upsert({
            where: { companyId_key_language: own },
            create: { ...own, body },
            update: { body },
          });
        }
      }
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "messageTemplate",
        entityId: key,
        entityLabel: t(`names.${key}`),
        action: "update",
        changes,
      });
    });
  }
  refresh();
  const tc = await getTranslations("common");
  return { status: "success", message: tc("saved") };
}

function isMessageKey(value: unknown): value is MessageKey {
  return (TEMPLATE_KEYS as readonly unknown[]).includes(value);
}
