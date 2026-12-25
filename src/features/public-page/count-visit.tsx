"use client";

import { useEffect } from "react";

/**
 * Tells the server that the buyer opened the link: once per tab, so a reload doesn't count again.
 * Done from the browser, because WhatsApp fetches the page for its preview but runs no scripts.
 */
export function CountVisit({ token }: { token: string }) {
  useEffect(() => {
    const key = `seen:${token}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage is switched off: then a reload counts again, which does no harm.
    }
    void fetch(`/p/${token}/visit`, { method: "POST", keepalive: true }).catch(() => undefined);
  }, [token]);
  return null;
}
