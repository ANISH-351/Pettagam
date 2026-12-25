import "server-only";
import { getTranslations } from "next-intl/server";
import type { Language } from "@/generated/prisma/enums";
import { languageToLocale } from "@/i18n/config";
import type { ScopedDb } from "@/server/tenant";
import type { MessageKey } from "./placeholders";

export type MessageTexts = Record<Language, { text: string; original: string }>;

export async function originalText(key: MessageKey, language: Language): Promise<string> {
  const t = await getTranslations({ locale: languageToLocale(language), namespace: "messageTemplates" });
  return t.raw(key) as string;
}

/** The company's own text in both languages, or the one the app came with. */
export async function messageTexts(db: ScopedDb, key: MessageKey): Promise<MessageTexts> {
  const [rows, en, ta] = await Promise.all([
    db.messageTemplate.findMany({ where: { key } }),
    originalText(key, "EN"),
    originalText(key, "TA"),
  ]);
  const own = (language: Language) => rows.find((row) => row.language === language)?.body;
  return { EN: { text: own("EN") ?? en, original: en }, TA: { text: own("TA") ?? ta, original: ta } };
}
