import "server-only";
import * as XLSX from "xlsx";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Text, or a number that Excel should be able to calculate with (a rate, a GST rate). */
export type SheetCell = string | number;

function toCell(value: SheetCell): XLSX.CellObject | null {
  if (typeof value === "number") return { t: "n", v: value, z: Number.isInteger(value) ? "0" : "0.00" };
  return value === "" ? null : { t: "s", v: value, z: "@" };
}

/**
 * A sheet of plain cells. A string is always written as text, never as a formula or a number: a cell
 * that starts with "=" stays harmless, and long numbers keep all their digits.
 */
function plainSheet(rows: readonly (readonly SheetCell[])[]): XLSX.WorkSheet {
  const sheet = XLSX.utils.aoa_to_sheet(rows.map((row) => row.map(toCell)));
  const columns = Math.max(0, ...rows.map((row) => row.length));
  sheet["!cols"] = Array.from({ length: columns }, (_, column) => {
    const longest = Math.max(...rows.slice(0, 50).map((row) => String(row[column] ?? "").length));
    return { wch: Math.min(60, Math.max(12, longest + 2)) };
  });
  return sheet;
}

/** An .xlsx download with one or more sheets. */
export function workbookResponse(fileName: string, sheets: { name: string; rows: SheetCell[][] }[]): Response {
  const book = XLSX.utils.book_new();
  for (const { name, rows } of sheets) {
    // Excel allows 31 characters in a sheet name and none of \ / ? * [ ] :
    XLSX.utils.book_append_sheet(book, plainSheet(rows), name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  }
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  return new Response(bytes, {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
