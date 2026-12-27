import { Skeleton } from "@/components/ui/skeleton";

/** Home while it loads: the greeting, the cards and a list, where they will stand. */
export default function Loading() {
  const card = "rounded-xl bg-card p-4 ring-1 ring-foreground/10";
  return (
    <div aria-busy="true" className="grid animate-in gap-6 duration-300 fade-in-0">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${card} space-y-2 ${i === 0 ? "max-sm:col-span-3" : ""}`}>
            <Skeleton className="h-7 w-4/5" />
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
      <div className={`${card} space-y-4`}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
