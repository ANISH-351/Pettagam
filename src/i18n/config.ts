import type { Language } from "@/generated/prisma/enums";

export const locales = ["en", "ta"] as const;
export type AppLocale = (typeof locales)[number];
export const defaultLocale: AppLocale = "en";

/** Holds the screen language. Mirrors `user.language` once someone has logged in. */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function languageToLocale(language: Language): AppLocale {
  return language === "TA" ? "ta" : "en";
}

export function localeToLanguage(locale: AppLocale): Language {
  return locale === "ta" ? "TA" : "EN";
}

/** A language that came from a form or an address; anything unknown is English. */
export function languageOf(value: unknown): Language {
  return value === "TA" ? "TA" : "EN";
}
