"use client";

import { useLocale, useTranslations } from "next-intl";
import { useServerCall } from "@/components/shared/use-server-call";
import { setLanguageAction } from "@/features/auth/actions";
import { locales, type AppLocale } from "@/i18n/config";
import { cn } from "@/lib/utils";

const LABEL_KEY = { en: "EN", ta: "TA" } as const;

/** English / தமிழ். Saves the choice on the user (when logged in) and in a cookie. */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("languages");
  const [pending, call] = useServerCall();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cn("inline-flex shrink-0 rounded-full border bg-muted p-0.5", pending && "opacity-60", className)}
    >
      {locales.map((option) => {
        const selected = option === locale;
        return (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={selected}
            disabled={pending}
            onClick={() => {
              if (!selected) call(() => setLanguageAction(option));
            }}
            className={cn(
              "h-10 min-w-11 rounded-full px-3 text-sm font-medium transition-colors",
              selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(LABEL_KEY[option])}
          </button>
        );
      })}
    </div>
  );
}
