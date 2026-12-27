import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { HtmlLang } from "@/components/layout/html-lang";
import { LanguageToggle } from "@/components/layout/language-toggle";
import { LogoMark } from "@/components/layout/logo";
import { Toaster } from "@/components/ui/sonner";
import { PhoneApp } from "@/features/install/components/phone-app";
import { INSTALLABLE } from "@/features/install/metadata";

// Login and password screens: no navigation, just the language toggle. Reads the language
// cookie, so (like the signed-in area) it isn't an instant static shell.
export const instant = false;

export const metadata = INSTALLABLE;

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const t = await getTranslations("common");

  return (
    <NextIntlClientProvider>
      <div lang={locale} className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-lg font-semibold tracking-tight">{t("appName")}</span>
          </div>
          <LanguageToggle />
        </header>
        <main className="flex flex-1 justify-center px-4 pt-4 pb-12 sm:items-center sm:pt-0">{children}</main>
      </div>
      <Toaster position="top-center" />
      <HtmlLang lang={locale} />
      <PhoneApp />
    </NextIntlClientProvider>
  );
}
