import type messages from "../../messages/en.json";
import type { AppLocale } from "./config";

// Makes translation keys type-checked: a missing or misspelled key fails `npm run typecheck`.
declare module "next-intl" {
  interface AppConfig {
    Locale: AppLocale;
    Messages: typeof messages;
  }
}
