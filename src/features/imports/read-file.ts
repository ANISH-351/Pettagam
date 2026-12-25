import { inflateRawSync } from "node:zlib";
import * as XLSX from "xlsx";

// Reads the first sheet of an uploaded .xlsx, .xls or .csv file into plain text cells.
// Server only: SheetJS is heavy, so it never goes to the phone.

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;
const MAX_COLUMNS = 60;
/** An .xlsx is a zip: 2 MB could unpack to gigabytes. Real lists of 5,000 rows stay far below this. */
const MAX_UNPACKED_BYTES = 60 * 1024 * 1024;

/** `row` is the row number Excel shows, so people can find the row in their own file. */
export type SheetRow = { row: number; cells: string[] };

export type ReadProblem = "wrongType" | "unreadable" | "empty" | "tooBig";
export type ReadResult = { ok: true; rows: SheetRow[] } | { ok: false; problem: ReadProblem };

type Kind = "xlsx" | "xls" | "csv";

/** What the file really is, from its first bytes: the name alone proves nothing. */
function kindOf(bytes: Uint8Array, fileName: string): Kind | null {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "xlsx";
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return "xls";
  return /\.(csv|txt)$/i.test(fileName) ? "csv" : null;
}

/** Unpacks each part of the zip with a hard limit, before SheetJS sees it. */
function unpacksTooBig(bytes: Uint8Array): boolean {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end === -1) throw new Error("Not a complete zip file");
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  let left = MAX_UNPACKED_BYTES;
  for (let i = 0; i < count; i++) {
    const method = buffer.readUInt16LE(at + 10);
    const packed = buffer.readUInt32LE(at + 20);
    const local = buffer.readUInt32LE(at + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    if (method === 0) {
      left -= packed;
    } else {
      try {
        left -= inflateRawSync(buffer.subarray(start, start + packed), { maxOutputLength: Math.max(left, 1) }).length;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") return true;
        throw error;
      }
    }
    if (left <= 0) return true;
    at += 46 + buffer.readUInt16LE(at + 28) + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return false;
}

/** Excel saves CSV as UTF-8 or in the old Windows alphabet, and "Unicode text" as UTF-16. */
function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** 15 digits is all Excel keeps; this drops artefacts like 1234.5600000000002. */
const numberText = (value: number) => String(Number(value.toPrecision(15)));

/** A cell as the text a person would type: 919843122345, never 9.19843E+11, and 5%, not 0.05. */
function cellText(cell: XLSX.CellObject | undefined, date1904: boolean): string {
  if (!cell || cell.v === undefined || cell.v === null || cell.t === "e" || cell.t === "z") return "";
  if (cell.t === "n") {
    if (cell.z && XLSX.SSF.is_date(String(cell.z))) {
      // Not as it is displayed: Excel's usual date format would come out with the month first.
      const date = XLSX.SSF.parse_date_code(Number(cell.v), { date1904 });
      if (!date || Number(cell.v) < 1) return cell.w ?? String(cell.v); // only a time
      return [String(date.d).padStart(2, "0"), String(date.m).padStart(2, "0"), date.y].join("-");
    }
    if (String(cell.z ?? "").includes("%")) return `${numberText(Number(cell.v) * 100)}%`;
    return numberText(Number(cell.v));
  }
  return String(cell.v).trim();
}

/** Every row of the first sheet that has something in it. */
export function readSheet(bytes: Uint8Array, fileName: string): ReadResult {
  const kind = kindOf(bytes, fileName);
  if (!kind) return { ok: false, problem: "wrongType" };

  try {
    let book: XLSX.WorkBook;
    if (kind === "csv") {
      const text = decodeText(bytes);
      if (text.includes("\0")) return { ok: false, problem: "wrongType" };
      // raw: keep "0421…" and long numbers as they are written.
      book = XLSX.read(text, { type: "string", raw: true, dense: true });
    } else {
      if (kind === "xlsx" && unpacksTooBig(bytes)) return { ok: false, problem: "tooBig" };
      book = XLSX.read(bytes, { type: "array", dense: true, sheets: 0, cellNF: true, cellFormula: false, cellHTML: false });
    }

    const sheet = book.Sheets[book.SheetNames[0]];
    const data = (sheet?.["!data"] ?? []) as (XLSX.CellObject | undefined)[][];
    const date1904 = book.Workbook?.WBProps?.date1904 === true;
    const rows: SheetRow[] = [];
    for (let r = 0; r < data.length; r++) {
      const cells = Array.from(data[r] ?? [], (cell) => cellText(cell, date1904)).slice(0, MAX_COLUMNS);
      while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
      if (cells.length > 0) rows.push({ row: r + 1, cells });
    }
    return rows.length > 0 ? { ok: true, rows } : { ok: false, problem: "empty" };
  } catch {
    return { ok: false, problem: "unreadable" };
  }
}
