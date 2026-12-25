import type { ColumnMatches } from "./match-columns";
import type { SheetRow } from "./read-file";

// What the row checks of every import share. No database and no translations here.

export type RowStatus = "add" | "fill" | "skip" | "problem";

/** What an import does with one row of the file, and what there is to say about it. */
export type CheckedRow<Message = string> = {
  row: number;
  /** The name in the file, to recognise the row by. */
  name: string;
  status: RowStatus;
  messages: Message[];
};

export type CheckSummary = Record<RowStatus, number>;

export function summarize(rows: readonly { status: RowStatus }[]): CheckSummary {
  const summary: CheckSummary = { add: 0, fill: 0, skip: 0, problem: 0 };
  for (const row of rows) summary[row.status]++;
  return summary;
}

/** What people type into a cell that has no value. */
const isBlank = (text: string) => /^(-+|\.+|n\/?a|nil|null|none)$/i.test(text);

/** The cells of one row, by field; blanks like "-" and "N/A" become "" (but not in the `keep` fields). */
export function readCells<K extends string>(
  row: SheetRow,
  fields: readonly K[],
  matches: ColumnMatches<K>,
  keep: readonly K[] = [],
): Record<K, string> {
  return Object.fromEntries(
    fields.map((field) => {
      const column = matches[field];
      const text = column === null ? "" : (row.cells[column] ?? "").trim();
      return [field, isBlank(text) && !keep.includes(field) ? "" : text];
    }),
  ) as Record<K, string>;
}

/** "Rs. 2,00,000.00 Dr" → "2,00,000.00"; anything unusual is left for the form rule to refuse. */
export const cleanAmount = (text: string) =>
  text
    .replace(/^(rs\.?|inr|₹)\s*/i, "")
    .replace(/\s*(dr|cr)\.?$/i, "")
    .replace(/\s*\/-$/, "")
    .trim();
