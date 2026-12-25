"use client";

import { useEffect } from "react";

/**
 * The root layout stays static, so <html lang> is fixed at "en". Dialogs and toasts render
 * outside the page wrapper that carries the language, so keep <html lang> in step as well
 * (screen readers pick their voice from it).
 */
export function HtmlLang({ lang }: { lang: string }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
