"use client";

import { useEffect } from "react";

type NavigateEvent = Event & {
  navigationType: string;
  destination: { url: string };
};

/**
 * Asks before a form with unsaved changes is left: by a link, by Back (in browsers with the
 * Navigation API), or by closing the page. `onLeave` runs when the person leaves anyway. The question
 * is the browser's own, because only that one can hold a navigation back until it is answered.
 */
export function useUnsavedGuard(dirty: boolean, question: string, onLeave: () => void) {
  useEffect(() => {
    if (!dirty) return;
    const elsewhere = (url: string) => new URL(url, location.href).pathname !== location.pathname;
    let leaving = false;
    const mayLeave = () => {
      leaving = leaving || window.confirm(question);
      if (leaving) onLeave();
      return leaving;
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.origin !== location.origin || !elsewhere(link.href)) return;
      if (mayLeave()) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const onNavigate = (event: Event) => {
      const { navigationType, destination, cancelable } = event as NavigateEvent;
      if (navigationType === "traverse" && cancelable && elsewhere(destination.url) && !mayLeave()) event.preventDefault();
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving) event.preventDefault(); // the browser shows its own words here
    };

    const navigation = (window as unknown as { navigation?: EventTarget }).navigation;
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [dirty, question, onLeave]);
}
