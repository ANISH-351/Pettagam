"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type Bar = {
  key: string;
  /** "Dec" */
  month: string;
  /** "7.2" */
  short: string;
  /** "Dec 2026: ₹7,19,298.00" */
  exact: string;
  /** Of the highest bar, 0 to 100. */
  height: number;
};

/**
 * Money received by month: six bars drawn by ourselves (plans/11-dashboard.md, Q2). The amount stands above each
 * bar in lakhs; a tap, the keyboard or the mouse shows the exact one below. One colour, the chosen month darker.
 */
export function ReceivedChart({ bars, title, unit }: { bars: Bar[]; title: string; unit: string }) {
  const [chosen, setChosen] = useState(bars.length - 1);
  return (
    <section className="grid min-w-0 gap-2">
      <h2 className="flex min-h-11 flex-wrap items-center gap-x-2 font-semibold">
        {title}
        <span className="text-sm font-normal text-muted-foreground">{unit}</span>
      </h2>
      <div className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <div role="group" aria-label={title} className="grid auto-cols-fr grid-flow-col">
          {bars.map((bar, index) => (
            <button
              key={bar.key}
              type="button"
              aria-label={bar.exact}
              aria-pressed={index === chosen}
              onClick={() => setChosen(index)}
              onMouseEnter={() => setChosen(index)}
              className="grid min-w-0 gap-1 rounded-md text-center text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex h-36 flex-col justify-end gap-1 border-b border-foreground/20 px-1">
                <span className={cn("tabular-nums", index === chosen ? "font-semibold" : "text-muted-foreground")}>{bar.short}</span>
                <span
                  style={{ height: `${bar.height}%` }}
                  className={cn("w-full max-w-12 shrink-0 self-center rounded-t transition-colors", index === chosen ? "bg-[#1b3b7a]" : "bg-[#5b8bdb]")}
                />
              </span>
              <span className={cn("text-xs whitespace-nowrap sm:text-sm", index === chosen ? "font-medium" : "text-muted-foreground")}>{bar.month}</span>
            </button>
          ))}
        </div>
        <p className="text-center font-medium tabular-nums" aria-live="polite">
          {bars[chosen].exact}
        </p>
      </div>
    </section>
  );
}
