import { useTranslations } from "next-intl";
import { formatQty } from "@/lib/quantity";
import type { OrderDetail } from "../queries";

/** What has to be made and how much, without any price: the Supervisor's version of the lines. */
export function WorkList({ items }: { items: OrderDetail["items"] }) {
  const tu = useTranslations("units");
  return (
    <ol className="divide-y">
      {items.map((line, index) => (
        <li key={line.id} className="grid gap-1 py-3 first:pt-0 last:pb-0">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium wrap-anywhere">
              <span className="text-muted-foreground tabular-nums">{index + 1}.</span> {line.name}
            </p>
            <p className="shrink-0 text-lg font-semibold tabular-nums">
              {formatQty(line.qty)} <span className="text-sm font-normal">{tu(line.unit)}</span>
            </p>
          </div>
          {line.description && <p className="wrap-anywhere whitespace-pre-line">{line.description}</p>}
        </li>
      ))}
    </ol>
  );
}
