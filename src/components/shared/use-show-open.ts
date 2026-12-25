import { useEffect, useRef } from "react";

/** For a row of links that scrolls sideways on phones: brings the open one into view. Only the row moves, never the page. */
export function useShowOpen(open: string | undefined) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = ref.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !link) return;
    const [edge, own] = [row.getBoundingClientRect(), link.getBoundingClientRect()];
    if (own.right > edge.right || own.left < edge.left) row.scrollLeft += own.left - edge.left - (edge.width - own.width) / 2;
  }, [open]);
  return ref;
}
