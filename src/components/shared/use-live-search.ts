"use client";

import { useEffect, useRef, useState } from "react";

type Found<T> = { text: string; result: T | null };

/**
 * Searches on the server while someone types. `shown` stays on the last answer until the next one is
 * there; `failed` means there was no connection. `minLetters` 0 also searches for an empty text.
 */
export function useLiveSearch<T>(search: (text: string) => Promise<T>, minLetters: number, first?: T) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found<T> | null>(first === undefined ? null : { text: "", result: first });
  const latest = useRef("");
  const known = useRef(found?.text);
  const q = text.trim();
  const active = q.length >= minLetters;

  useEffect(() => {
    latest.current = q;
    if (!active || known.current === q) return;
    const timer = window.setTimeout(async () => {
      let result: T | null = null;
      try {
        result = await search(q);
      } catch {
        // No connection: `failed` below says so, and the next letter tries again.
      }
      // Answers can overtake each other on a slow connection: only the one for the newest text counts.
      if (latest.current !== q) return;
      known.current = result === null ? undefined : q;
      setFound({ text: q, result });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [q, active, search]);

  const searching = active && found?.text !== q;
  return {
    text,
    setText,
    searching,
    /** What the answer on screen was searched with. */
    shownText: active ? (found?.text ?? null) : null,
    shown: active ? (found?.result ?? null) : null,
    failed: active && !searching && found?.result === null,
  };
}
