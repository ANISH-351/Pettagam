import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";

export type ImportCount = { key: string; tone: StatusTone; text: string; count: number };

/** "6 new customers", "4 rows with problems" …; a count of zero isn't shown. */
export function CountBadges({ counts }: { counts: ImportCount[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {counts
        .filter((item) => item.count > 0)
        .map((item) => (
          <li key={item.key} className="max-w-full">
            <StatusBadge tone={item.tone} className="h-auto min-h-7 max-w-full py-1 text-sm whitespace-normal">
              {item.text}
            </StatusBadge>
          </li>
        ))}
    </ul>
  );
}
