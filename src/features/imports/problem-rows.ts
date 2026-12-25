import { columnLetter } from "./match-columns";
import type { SheetRow } from "./read-file";
import type { CheckedRow } from "./rows";

/** The rows that are left out, with the file's own columns and what is wrong, for the Excel download. */
export function problemRows(
  upload: { headers: string[]; rows: SheetRow[] },
  checked: readonly CheckedRow[],
): { headers: string[]; rows: { cells: string[]; problem: string }[] } {
  const cellsByRow = new Map(upload.rows.map((row) => [row.row, row.cells]));
  return {
    headers: upload.headers.map((header, i) => header || columnLetter(i)),
    rows: checked
      .filter((row) => row.status === "problem")
      .map((row) => ({ cells: cellsByRow.get(row.row) ?? [], problem: row.messages.join(" ") })),
  };
}
