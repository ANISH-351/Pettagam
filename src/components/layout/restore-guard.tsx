"use client";

import { useEffect } from "react";

/**
 * When the browser brings back a signed-in page from its back/forward cache (for example with
 * Back after logging out), load it again so the server checks the login first.
 */
export function RestoreGuard() {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
