import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE, type AppLocale } from "./config";

// No language in the URL: the screen language comes from the NEXT_LOCALE cookie, which the
// language toggle and login keep in step with the user's saved choice.
// Server code can still ask for a specific language, e.g. getTranslations({ locale: "ta" })
// for a WhatsApp message in the receiver's language.
export default getRequestConfig(async ({ locale: requested }) => {
  let locale: AppLocale;
  if (isLocale(requested)) {
    locale = requested;
  } else {
    const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    locale = isLocale(fromCookie) ? fromCookie : defaultLocale;
  }

  return {
    locale,
    timeZone: "Asia/Kolkata",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
