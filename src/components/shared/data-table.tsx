import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  className?: string;
};

/**
 * A list that shows as cards on phones and as a table from 768 px up (PHASE1_PLAN §2).
 * Each card links to `rowHref`; on the table, the first column carries the link.
 */
export function DataTable<T>({
  rows,
  rowKey,
  columns,
  card,
  rowHref,
  cardAside,
  cardFooter,
  caption,
}: {
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  /** The phone layout of one row: the most important info at a glance. */
  card: (row: T) => React.ReactNode;
  rowHref?: (row: T) => string;
  /** Buttons beside a card, outside its link (say, Call and WhatsApp). */
  cardAside?: (row: T) => React.ReactNode;
  /** Buttons under a card, outside its link, when there are too many for beside it. */
  cardFooter?: (row: T) => React.ReactNode;
  caption?: string;
}) {
  return (
    <>
      <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="flex flex-wrap items-center">
            {rowHref ? (
              <Link
                href={rowHref(row)}
                className="flex min-h-16 min-w-0 flex-1 items-center gap-3 p-4 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0 flex-1">{card(row)}</div>
                {!cardAside && <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
              </Link>
            ) : (
              <div className="min-w-0 flex-1 p-4">{card(row)}</div>
            )}
            {cardAside && <div className="flex shrink-0 items-center gap-1 pr-2">{cardAside(row)}</div>}
            {cardFooter && (
              <div className="-mt-2 flex w-full items-center gap-1 px-2 pb-2.5 empty:hidden">{cardFooter(row)}</div>
            )}
          </li>
        ))}
      </ul>

      <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
        <Table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} className={cn("h-11 px-4", column.className)}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((column, index) => (
                  <TableCell key={column.key} className={cn("px-4 py-3", column.className)}>
                    {index === 0 && rowHref ? (
                      <Link href={rowHref(row)} className="font-medium hover:underline underline-offset-4">
                        {column.cell(row)}
                      </Link>
                    ) : (
                      column.cell(row)
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
