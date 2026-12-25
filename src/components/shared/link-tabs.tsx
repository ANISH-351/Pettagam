"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useShowOpen } from "./use-show-open";

export type LinkTab = {
  key: string;
  label: React.ReactNode;
  /** No href: the tab isn't ready yet and shows `soonLabel`. */
  href?: string;
  active?: boolean;
  soonLabel?: string;
};

/** Tabs that are links (the tab lives in the URL, so Back works); scrolls sideways on phones. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  const nav = useShowOpen(tabs.find((tab) => tab.active)?.key);
  return (
    <nav ref={nav} aria-label={label} className="-mx-4 overflow-x-auto [scrollbar-width:none] border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1">
        {tabs.map((tab) => (
          <li key={tab.key} className="shrink-0">
            {tab.href ? (
              <Link
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap",
                  tab.active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            ) : (
              <span
                aria-disabled
                className="inline-flex h-11 items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap text-muted-foreground/70"
              >
                {tab.label}
                {tab.soonLabel && (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                    {tab.soonLabel}
                  </span>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
