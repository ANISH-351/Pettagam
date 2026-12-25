import { cn } from "@/lib/utils";

// Status is always a coloured badge *and* text, never colour alone (PROJECT_SPEC §4):
// green = paid / completed / won, amber = pending / due soon / in progress,
// red = overdue / late / lost, grey = draft / closed.
export type StatusTone = "green" | "amber" | "red" | "grey" | "blue";

const TONES: Record<StatusTone, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-600/25",
  amber: "bg-amber-50 text-amber-900 ring-amber-600/30",
  red: "bg-red-50 text-red-800 ring-red-600/25",
  grey: "bg-slate-100 text-slate-700 ring-slate-500/25",
  blue: "bg-blue-50 text-blue-800 ring-blue-600/25",
};

const DOTS: Record<StatusTone, string> = {
  green: "bg-emerald-600",
  amber: "bg-amber-500",
  red: "bg-red-600",
  grey: "bg-slate-400",
  blue: "bg-blue-600",
};

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOTS[tone])} aria-hidden />
      {children}
    </span>
  );
}
