import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readSheet } from "./read-file";

const text = (value: string) => new TextEncoder().encode(value);

function book(rows: unknown[][], bookType: XLSX.BookType = "xlsx"): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "First");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["second sheet"]]), "Second");
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType, compression: true }) as ArrayBuffer);
}

describe("readSheet", () => {
  it.each(["xlsx", "biff8"] as const)("reads the first sheet of a %s file, numbers as they are written", (type) => {
    const result = readSheet(book([["Name", "Mobile"], [], ["Annai", 919843122345], ["தமிழ்", 1234.56]], type), "list.xls");
    expect(result).toEqual({
      ok: true,
      rows: [
        { row: 1, cells: ["Name", "Mobile"] },
        { row: 3, cells: ["Annai", "919843122345"] },
        { row: 4, cells: ["தமிழ்", "1234.56"] },
      ],
    });
  });

  it("reads a CSV: UTF-8, UTF-16 and the old Windows alphabet, keeping leading zeros", () => {
    const expected = { ok: true, rows: [{ row: 1, cells: ["Name", "Phone"] }, { row: 2, cells: ["Café, Erode", "04212234567"] }] };
    const csv = 'Name,Phone\r\n"Café, Erode",04212234567\r\n';
    expect(readSheet(text(csv), "a.csv")).toEqual(expected);
    expect(readSheet(text(`\uFEFF${csv}`), "a.csv")).toEqual(expected);
    expect(readSheet(new Uint8Array(Buffer.from(`\uFEFF${csv}`, "utf16le")), "a.csv")).toEqual(expected);
    expect(readSheet(new Uint8Array(Buffer.from(csv, "latin1")), "a.csv")).toEqual(expected);
  });

  it("refuses other files, whatever they are called", () => {
    expect(readSheet(text("%PDF-1.7"), "list.xlsx")).toEqual({ ok: false, problem: "wrongType" });
    expect(readSheet(new Uint8Array([1, 0, 2, 0, 3]), "list.csv")).toEqual({ ok: false, problem: "wrongType" });
    expect(readSheet(new Uint8Array([0x50, 0x4b, 3, 4, 9, 9, 9]), "list.xlsx")).toEqual({ ok: false, problem: "unreadable" });
    expect(readSheet(text("\n\n"), "list.csv")).toEqual({ ok: false, problem: "empty" });
  });

  it("refuses a small file that unpacks to something huge", () => {
    const packed = deflateRawSync(Buffer.alloc(61 * 1024 * 1024));
    const name = Buffer.from("a.xml");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(100, 24); // lies about its real size
    central.writeUInt16LE(name.length, 28);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(1, 8);
    end.writeUInt16LE(1, 10);
    end.writeUInt32LE(central.length + name.length, 12);
    end.writeUInt32LE(local.length + name.length + packed.length, 16);
    const zip = new Uint8Array(Buffer.concat([local, name, packed, central, name, end]));
    expect(readSheet(zip, "bomb.xlsx")).toEqual({ ok: false, problem: "tooBig" });
  });

  it("reads a percent cell as people see it", () => {
    const wb = XLSX.utils.book_new();
    const cells = [[{ t: "n", v: 0.05, z: "0%" }, { t: "n", v: 0.28, z: "0.00%" }, { t: "n", v: 0.05, z: "0.00" }]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cells), "Rates");
    const bytes = new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
    expect(readSheet(bytes, "rates.xlsx")).toEqual({ ok: true, rows: [{ row: 1, cells: ["5%", "28%", "0.05"] }] });
  });

  it("reads the sample file for the demo", () => {
    const file = readFileSync(new URL("../../../prisma/seed/files/sample-customers.xlsx", import.meta.url));
    const result = readSheet(new Uint8Array(file), "sample-customers.xlsx");
    expect(result.ok && result.rows.length).toBe(15);
  });
});
