"use client";

import en from "../../messages/en.json";
import ta from "../../messages/ta.json";
import "./globals.css";

// Last-resort error page (the root layout itself failed), so it can't read the language: both are shown.
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center font-sans">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">{en.errorPage.title}</h1>
          <p className="text-muted-foreground">{en.errorPage.text}</p>
        </div>
        <div lang="ta" className="space-y-1">
          <p className="text-xl font-semibold">{ta.errorPage.title}</p>
          <p className="text-muted-foreground">{ta.errorPage.text}</p>
        </div>
        <button
          type="button"
          onClick={() => retry()}
          className="h-11 rounded-lg bg-primary px-5 font-medium text-primary-foreground"
        >
          {en.errorPage.retry} · <span lang="ta">{ta.errorPage.retry}</span>
        </button>
      </body>
    </html>
  );
}
