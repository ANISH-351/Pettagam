"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const MARK = "openedPanel";

/** The panel state in `?<name>=<value>`; the two hooks below give it a friendlier shape. */
function usePanelParam(name: string) {
  const pathname = usePathname();
  const params = useSearchParams();
  const value = params.get(name) || null;

  // Opened by a button on this screen? Then closing means going back, not leaving an extra step behind.
  const openedHere = useRef(false);
  useEffect(() => {
    if (value) openedHere.current = window.history.state?.[MARK] === name;
  }, [value, name]);

  const hrefWith = useCallback(
    (next: string | null) => {
      const query = new URLSearchParams(params);
      if (next) query.set(name, next);
      else query.delete(name);
      const text = query.toString();
      return text ? `${pathname}?${text}` : pathname;
    },
    [name, params, pathname],
  );

  const show = useCallback(
    (next: string) => window.history.pushState({ [MARK]: name }, "", hrefWith(next)),
    [hrefWith, name],
  );
  const close = useCallback(() => {
    if (openedHere.current) window.history.back();
    else window.history.replaceState(null, "", hrefWith(null));
  }, [hrefWith]);

  return { value, show, close };
}

/**
 * A panel with its own address: open while the URL has `?<name>=1`, so Back closes it, a link can
 * open it, and opening it doesn't wait for the server.
 */
export function useUrlPanel(name: string) {
  const { value, show, close } = usePanelParam(name);
  return { open: value === "1", show: useCallback(() => show("1"), [show]), close };
}

/** The same for a panel about one row of a list: `?<name>=<id>`. */
export function useUrlPanelFor(name: string) {
  const { value, show, close } = usePanelParam(name);
  return { id: value, show, close };
}
