import { cn } from "@/lib/utils";

/** The app mark: a rounded box (பெட்டகம் = a chest for keeping valuables). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M8 13.5h16v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z M7 10.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H7z"
        className="fill-primary-foreground/95"
      />
      <rect x="14" y="12" width="4" height="5" rx="1" className="fill-primary" />
    </svg>
  );
}
