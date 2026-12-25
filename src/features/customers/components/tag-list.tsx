import { cn } from "@/lib/utils";

/** A customer's tags as small grey labels. */
export function TagList({ tags, className }: { tags: { name: string }[]; className?: string }) {
  if (tags.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)}>
      {tags.map((tag) => (
        <li
          key={tag.name}
          className="inline-flex h-6 items-center rounded-full bg-secondary px-2 text-xs font-medium text-secondary-foreground"
        >
          {tag.name}
        </li>
      ))}
    </ul>
  );
}
