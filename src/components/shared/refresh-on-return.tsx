"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { todayIST, toISODate } from "@/lib/dates";

const AWAY_MS = 30_000;
const CHECK_DAY_MS = 60_000;

/**
 * Fresh data when someone comes back to the app after a while, and when a new day starts while it
 * is open: a phone left open overnight must not show yesterday's follow-ups. Text typed into a form
 * stays.
 */
export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let day = toISODate(todayIST());
    let leftAt: number | null = null;
    let stopped = false;

    const refresh = async () => {
      // Without a connection Next would reload the whole page, and half-typed text would be lost.
      try {
        await fetch("/favicon.ico", { method: "HEAD", cache: "no-store" });
      } catch {
        return;
      }
      if (stopped) return;
      day = toISODate(todayIST());
      router.refresh();
    };
    const newDay = () => toISODate(todayIST()) !== day;

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        leftAt = Date.now();
        return;
      }
      const away = leftAt === null ? 0 : Date.now() - leftAt;
      leftAt = null;
      if (away >= AWAY_MS || newDay()) void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && newDay()) void refresh();
    }, CHECK_DAY_MS);

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [router]);

  return null;
}
