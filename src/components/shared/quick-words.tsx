"use client";

import type { RefObject } from "react";
import { withWord } from "@/lib/quick-words";

/**
 * Ready words that fill a text box in one tap: "No answer", "Will call back". They are only text;
 * people can add to them. The keyboard stays closed: one tap should be enough.
 */
export function QuickWords({
  label,
  words,
  target,
}: {
  label: string;
  words: string[];
  target: RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {words.map((word) => (
        <button
          key={word}
          type="button"
          className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 py-1.5 text-left text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-secondary"
          onClick={() => {
            if (target.current) target.current.value = withWord(target.current.value, word, words);
          }}
        >
          {word}
        </button>
      ))}
    </div>
  );
}
