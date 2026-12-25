import { describe, expect, it } from "vitest";
import type { ColumnMatches } from "@/features/imports/match-columns";
import { summarize } from "@/features/imports/rows";
import { ITEM_IMPORT_KEYS, type ItemImportKey } from "./import-fields";
import { checkItemRows, readGstRate, readHsn, readRate, type ExistingItem, type ItemCheckOptions } from "./import-rows";

const matches = Object.fromEntries(ITEM_IMPORT_KEYS.map((key, i) => [key, i])) as ColumnMatches<ItemImportKey>;
type Row = Partial<Record<ItemImportKey, string>>;
const rowsOf = (...rows: Row[]) =>
  rows.map((values, i) => ({ row: i + 2, cells: ITEM_IMPORT_KEYS.map((key) => values[key] ?? "") }));

const polo: ExistingItem = {
  id: "i1",
  name: "Polo T-shirt",
  unit: "PCS",
  gstRate: "5",
  defaultRate: "285.00",
  hsnCode: "6105",
  category: "T-shirts",
  description: null,
};
const check = (rows: Row[], options: Partial<ItemCheckOptions> = {}) =>
  checkItemRows(rowsOf(...rows), matches, {
    existing: [],
    updateExisting: false,
    defaultUnit: null,
    defaultGstRate: null,
    ...options,
  });
const update = (rows: Row[], existing: ExistingItem[] = [polo]) => check(rows, { existing, updateExisting: true });

describe("readGstRate", () => {
  it.each([
    ["5", "5"], ["5%", "5"], ["5.00", "5"], ["GST 5%", "5"], ["GST@18", "18"], ["18% GST", "18"], ["IGST 18 %", "18"],
    ["0.05", "5"], ["0.18", "18"], ["0.4", "40"], ["0", "0"], ["0%", "0"], ["Nil rated", "0"], ["Exempt", "0"], ["40", "40"],
  ])("%s → %s", (text, rate) => {
    expect(readGstRate(text)).toEqual({ kind: "rate", rate });
  });

  it.each(["12", "12%", "0.12", "GST 28%", "0.28"])("%s has ended", (text) => {
    expect(readGstRate(text).kind).toBe("old");
  });

  it.each(["3%", "0.05%", "1", "2.5+2.5", "Taxable", "Nil", "55"])("%s is not a rate we know", (text) => {
    expect(readGstRate(text)).toEqual({ kind: "unknown" });
  });

  it.each(["", " ", "-", "N/A"])("“%s” is empty", (text) => {
    expect(readGstRate(text)).toEqual({ kind: "empty" });
  });
});

describe("readHsn", () => {
  it.each([
    ["6109", "6109", null],
    ["902", "0902", "902"],
    ["90210", "090210", "90210"],
    ["6109.10", "610910", null],
    ["6109.1", "61091", null], // 6109.10 from a number cell: too unclear to repair, so the form rule refuses it
    ["HSN: 6109", "6109", null],
    ["", "", null],
  ])("%s → %s", (text, code, from) => {
    expect(readHsn(text)).toEqual({ code, from });
  });
});

describe("readRate", () => {
  it.each([
    ["₹1,250.00", "1,250.00"],
    ["Rs. 185/-", "185"],
    ["185.00/Nos", "185.00"], // Tally
    ["194.2500001", "194.25"], // from a formula
    ["129.625", "129.63"],
    ["0", ""],
    ["0.00", ""],
    ["", ""],
    ["185/doz", "185/doz"], // another unit than the row's: refused later
    ["ask", "ask"],
  ])("%s → “%s”", (text, rate) => {
    expect(readRate(text, "PCS")).toBe(rate);
  });
});

describe("checkItemRows", () => {
  it("adds a good row, cleaned up", () => {
    const [row] = check([{ name: " Round  neck T-shirt ", hsnCode: "6109", unit: "Nos", gstRate: "0.05", defaultRate: "₹185", category: "T-shirts", description: "-" }]);
    expect(row).toMatchObject({
      status: "add",
      messages: [],
      data: { name: "Round neck T-shirt", hsnCode: "6109", unit: "PCS", gstRate: "5", category: "T-shirts", description: null },
    });
    expect(row.data?.defaultRate?.toFixed(2)).toBe("185.00");
  });

  it("names every problem of a row, in the order of the columns", () => {
    const [bad, empty] = check([{ name: "Shawl", hsnCode: "62A", unit: "Box", gstRate: "12%", defaultRate: "ask" }, { hsnCode: "6109" }]);
    expect(bad.status).toBe("problem");
    expect(bad.messages).toEqual([
      { kind: "field", field: "hsnCode", error: "invalidHsn" },
      { kind: "unknownUnit", value: "Box" },
      { kind: "oldGstRate", rate: "12" },
      { kind: "field", field: "defaultRate", error: "invalidAmount" },
    ]);
    expect(empty.messages).toEqual([
      { kind: "field", field: "name", error: "required" },
      { kind: "field", field: "unit", error: "required" },
      { kind: "field", field: "gstRate", error: "required" },
    ]);
  });

  it("uses the picked unit and GST rate only for empty cells", () => {
    const rows = check([{ name: "A" }, { name: "B", unit: "kg", gstRate: "18" }, { name: "C", unit: "Set", gstRate: "Nil" }], {
      defaultUnit: "DOZ",
      defaultGstRate: "5",
    });
    expect(rows[0].data).toMatchObject({ unit: "DOZ", gstRate: "5" });
    expect(rows[1].data).toMatchObject({ unit: "KGS", gstRate: "18" });
    expect(rows[2].messages.map((message) => message.kind)).toEqual(["unknownUnit", "unknownGstRate"]);
  });

  it("puts back the first zero of an HSN, and says so", () => {
    const [row] = check([{ name: "Tea", hsnCode: "902", unit: "bag", gstRate: "5" }]);
    expect(row.data?.hsnCode).toBe("0902");
    expect(row.messages).toEqual([{ kind: "hsnZeroAdded", from: "902", to: "0902" }]);
  });

  it("points out a GST rate that doesn't fit the ₹2,500 rule, by the piece and by the dozen", () => {
    const garment = { hsnCode: "6110", gstRate: "5" };
    const rows = check([
      { ...garment, name: "A", unit: "pcs", defaultRate: "2500" },
      { ...garment, name: "B", unit: "pcs", defaultRate: "2500.01" },
      { ...garment, name: "C", unit: "doz", defaultRate: "9600" },
      { ...garment, name: "D", unit: "pcs", defaultRate: "500", gstRate: "18" },
      { ...garment, name: "E", unit: "kg", defaultRate: "9000" },
      { ...garment, name: "F", unit: "pcs", defaultRate: "9000", hsnCode: "3923" },
    ]);
    expect(rows.every((row) => row.status === "add")).toBe(true);
    expect(rows.map((row) => row.messages.map((message) => (message.kind === "garmentRate" ? message.expected : message.kind)))).toEqual([
      [], ["18"], [], ["5"], [], [],
    ]);
  });

  it("keeps the first good row of an item, whatever its capitals and spaces", () => {
    const rows = check([
      { name: "Vest", unit: "doz", gstRate: "12" },
      { name: "Vest", unit: "doz", gstRate: "5" },
      { name: " VEST ", unit: "doz", gstRate: "5" },
    ]);
    expect(rows.map((row) => row.status)).toEqual(["problem", "add", "skip"]);
    expect(rows[2].messages).toEqual([{ kind: "duplicateInFile", row: 3 }]);
    expect(summarize(rows)).toEqual({ add: 1, fill: 0, skip: 1, problem: 1 });
  });

  it("skips items that are already there", () => {
    const [row] = check([{ name: "polo t-shirt", defaultRate: "300" }], { existing: [polo] });
    expect(row).toMatchObject({ status: "skip", messages: [{ kind: "existsSkipped" }] });
  });

  it("replaces the rate from a list with only names and rates", () => {
    const [row] = update([{ name: "POLO T-shirt", defaultRate: "299.50" }]);
    expect(row).toMatchObject({
      status: "fill",
      fill: { itemId: "i1", name: "Polo T-shirt", changes: { defaultRate: ["285.00", "299.50"] } },
      messages: [{ kind: "rateChange", from: "285.00", to: "299.50" }],
    });
  });

  it("fills in only what is empty, and never empties a rate", () => {
    const [row] = update([{ name: "Polo T-shirt", hsnCode: "6109", category: "Shirts", description: "With collar", defaultRate: "" }]);
    expect(row.fill?.changes).toEqual({ description: [null, "With collar"] });
    const [zero] = update([{ name: "Polo T-shirt", defaultRate: "0" }]);
    expect(zero).toMatchObject({ status: "skip", messages: [] });
  });

  it("never changes the unit or GST rate, and leaves the rate when the unit differs", () => {
    const [unit, gst] = [
      update([{ name: "Polo T-shirt", unit: "dozen", defaultRate: "3400" }])[0],
      update([{ name: "Polo T-shirt", gstRate: "18", defaultRate: "300" }])[0],
    ];
    expect(unit).toMatchObject({ status: "skip", messages: [{ kind: "unitDiffers", saved: "PCS", file: "DOZ" }] });
    expect(gst.fill?.changes).toEqual({ defaultRate: ["285.00", "300.00"] });
    expect(gst.messages).toContainEqual({ kind: "gstDiffers", saved: "5", file: "18" });
  });

  it("warns when the new rate takes a garment over ₹2,500", () => {
    const [row] = update([{ name: "Polo T-shirt", defaultRate: "2600" }]);
    expect(row.messages).toContainEqual({ kind: "garmentRate", rate: "5", expected: "18" });
  });

  it("says nothing about items that didn't change (Download my items, unedited)", () => {
    const [row] = update([{ name: "Polo T-shirt", hsnCode: "6105", unit: "pcs", gstRate: "5", defaultRate: "285", category: "T-shirts" }]);
    expect(row).toMatchObject({ status: "skip", messages: [] });
  });
});
