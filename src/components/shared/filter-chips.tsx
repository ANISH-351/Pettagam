"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useShowOpen } from "./use-show-open";

export type Chip = { key: string; label: React.ReactNode; href: string; active: boolean };

/** Simple filter chips (All · Wholesale · Export …); on phones the row scrolls sideways. */
export function FilterChips({ label, chips, className }: { label: string; chips: Chip[]; className?: string }) {
  const nav = useShowOpen(chips.find((chip) => chip.active)?.key);
  return (
    <nav ref={nav} aria-label={label} className={cn("-mx-4 overflow-x-auto [scrollbar-width:none] px-4 sm:mx-0 sm:px-0", className)}>
      <ul className="flex gap-2 pb-1">
        {chips.map((chip) => (
          <li key={chip.key} className="shrink-0">
            <Link
              href={chip.href}
              aria-current={chip.active ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                chip.active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-foreground hover:bg-muted",
              )}
            >
              {chip.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
