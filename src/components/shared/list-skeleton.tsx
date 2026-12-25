import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder while a screen loads: a title, then a few rows. Used by loading.tsx files. */
export function ListSkeleton({ rows = 5, withHeader = true }: { rows?: number; withHeader?: boolean }) {
  return (
    <div aria-busy="true" className="animate-in fade-in-0 duration-300">
      {withHeader && (
        <div className="mb-5 space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      )}
      <div className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 p-4">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div aria-busy="true" className="animate-in fade-in-0 duration-300">
      <div className="mb-5 space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
