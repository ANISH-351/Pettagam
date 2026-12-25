import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Previous / Next links for server-rendered lists; the page number lives in the URL. */
export function Pagination({
  page,
  pageCount,
  hrefFor,
  labels,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  labels: { previous: string; next: string; pageOf: string };
}) {
  if (pageCount <= 1) return null;
  const linkClass = buttonVariants({ variant: "outline" });
  const disabledClass = cn(linkClass, "pointer-events-none opacity-40");

  return (
    <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label={labels.pageOf}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={linkClass} rel="prev">
          <ChevronLeft aria-hidden />
          {labels.previous}
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled>
          <ChevronLeft aria-hidden />
          {labels.previous}
        </span>
      )}
      {/* On phones the page number gets its own line: the Tamil buttons fill the width. */}
      <span className="order-first w-full text-center text-sm text-muted-foreground tabular-nums sm:order-none sm:w-auto">
        {labels.pageOf}
      </span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={linkClass} rel="next">
          {labels.next}
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled>
          {labels.next}
          <ChevronRight aria-hidden />
        </span>
      )}
    </nav>
  );
}
