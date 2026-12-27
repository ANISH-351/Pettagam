"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";

const subscribe = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/** One line at the top while the phone has no internet. */
export function NoInternet() {
  const t = useTranslations("connection");
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div role="status">
      {!online && (
        <p className="flex min-h-8 items-center justify-center gap-2 bg-amber-100 px-4 py-1 text-sm font-medium text-amber-950">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          {t("bar")}
        </p>
      )}
    </div>
  );
}
