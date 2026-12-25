import { describe, expect, it } from "vitest";
import { CUSTOMER_IMPORT_FIELDS, IMPORT_FIELD_KEYS } from "@/features/customers/import-fields";
import { ITEM_IMPORT_FIELDS, ITEM_IMPORT_KEYS } from "@/features/items/import-fields";
import en from "../../../messages/en.json";
import ta from "../../../messages/ta.json";
import { columnLetter, findHeaderRow, matchColumns, normalizeHeading } from "./match-columns";

const match = (headers: string[]) => matchColumns(headers, CUSTOMER_IMPORT_FIELDS);

describe("matchColumns", () => {
  it.each([
    ["English", en],
    ["Tamil", ta],
  ])("matches every heading of our own %s template", (_name, messages) => {
    const headings = IMPORT_FIELD_KEYS.map((key) => messages.imports.CUSTOMERS.columns[key]);
    expect(match(headings)).toEqual(Object.fromEntries(IMPORT_FIELD_KEYS.map((key, i) => [key, i])));
  });

  it("matches a Tally ledger list", () => {
    const headers = ["Sl No.", "Name of Ledger", "Under", "Mailing Name", "Address", "State Name", "PinCode", "Contact Person", "Mobile No.", "E-Mail", "GSTIN/UIN", "Default Credit Period"];
    const matches = match(headers);
    expect(matches).toMatchObject({
      name: 1,
      address: 4,
      state: 5,
      pincode: 6,
      contactPerson: 7,
      phone: 8,
      email: 9,
      gstin: 10,
      creditDays: 11,
      whatsappPhone: null,
      tags: null, // "Under" says "Sundry Debtors" on every row
    });
  });

  it("prefers the mobile column when there is a phone column too", () => {
    expect(match(["Party Name", "Phone No", "Mobile No"]).phone).toBe(2);
  });

  it("finds a heading inside a longer one, by whole words", () => {
    const matches = match(["Customer Full Name (as on GST)", "Primary Mobile Number", "Shop Address with landmark"]);
    expect(matches).toMatchObject({ name: 0, phone: 1, address: 2 });
    expect(match(["Mailed on"]).email).toBeNull();
  });

  it("never gives one column to two fields", () => {
    const used = Object.values(match(["Name", "Contact", "Mobile", "GST", "City", "State", "Type"])).filter((c) => c !== null);
    expect(new Set(used).size).toBe(used.length);
  });
});

describe("matchColumns for items", () => {
  const matchItems = (headers: string[]) => matchColumns(headers, ITEM_IMPORT_FIELDS);

  it.each([
    ["English", en],
    ["Tamil", ta],
  ])("matches every heading of our own %s template, and explains each", (_name, messages) => {
    const headings = ITEM_IMPORT_KEYS.map((key) => messages.imports.ITEMS.columns[key]);
    expect(matchItems(headings)).toEqual(Object.fromEntries(ITEM_IMPORT_KEYS.map((key, i) => [key, i])));
    expect(ITEM_IMPORT_KEYS.every((key) => messages.imports.ITEMS.howTo[key])).toBe(true);
  });

  it("matches a Tally stock list", () => {
    expect(matchItems(["Sl No.", "Name of Item", "Under", "Units", "HSN/SAC", "GST Rate", "Selling Price", "Closing Balance"])).toEqual({
      name: 1, category: 2, unit: 3, hsnCode: 4, gstRate: 5, defaultRate: 6, description: null,
    });
  });

  it("tells a rate from a tax rate", () => {
    expect(matchItems(["Item", "Rate %", "Rate"])).toMatchObject({ gstRate: 1, defaultRate: 2 });
    expect(matchItems(["Product", "Tax %", "Unit Price", "Unit"])).toMatchObject({ gstRate: 1, defaultRate: 2, unit: 3 });
  });

  it("never takes a purchase price, an MRP or half of the GST by itself", () => {
    const matches = matchItems(["Item Code", "Item Group", "Product Name", "Purchase Rate", "MRP Price", "CGST Tax Rate", "Rate incl GST"]);
    expect(matches).toMatchObject({ name: 2, category: 1, defaultRate: null, gstRate: null });
  });
});

describe("findHeaderRow", () => {
  const rows = (...cells: string[][]) => cells.map((c, i) => ({ row: i + 1, cells: c }));

  it("skips the company name and title that Tally prints on top", () => {
    const sheet = rows(["Sri Valli Knit Fashions"], ["List of customers"], ["Name", "Mobile", "City"], ["Annai", "9000001001", "Tiruppur"]);
    expect(findHeaderRow(sheet, CUSTOMER_IMPORT_FIELDS)).toBe(2);
  });

  it("takes a file that only has names", () => {
    expect(findHeaderRow(rows(["Name"], ["Annai Garments"]), CUSTOMER_IMPORT_FIELDS)).toBe(0);
  });

  it("falls back to the first row with two filled cells", () => {
    expect(findHeaderRow(rows(["Report"], ["AAA", "BBB"], ["x", "y"]), CUSTOMER_IMPORT_FIELDS)).toBe(1);
  });
});

it("normalizes headings", () => {
  expect(normalizeHeading("  GSTIN/UIN* ")).toBe("gstin uin");
  expect(normalizeHeading("Rate %")).toBe("rate percent");
  expect(normalizeHeading("மொபைல் எண்:")).toBe("மொபைல் எண்");
});

it("names columns like Excel", () => {
  expect([0, 25, 26, 51, 52].map(columnLetter)).toEqual(["A", "Z", "AA", "AZ", "BA"]);
});
