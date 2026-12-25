import { describe, expect, it } from "vitest";
import type { ColumnMatches } from "@/features/imports/match-columns";
import { summarize } from "@/features/imports/rows";
import { stateCodeFromText } from "@/features/imports/state-name";
import { IMPORT_FIELD_KEYS, type ImportFieldKey } from "./import-fields";
import { checkRows, FILL_FIELDS, readPhones, type ExistingCustomer } from "./import-rows";

const matches = Object.fromEntries(IMPORT_FIELD_KEYS.map((key, i) => [key, i])) as ColumnMatches<ImportFieldKey>;
const rowsOf = (...rows: Partial<Record<ImportFieldKey, string>>[]) =>
  rows.map((values, i) => ({ row: i + 2, cells: IMPORT_FIELD_KEYS.map((key) => values[key] ?? "") }));

const existing = (values: Partial<ExistingCustomer>): ExistingCustomer => ({
  ...(Object.fromEntries(FILL_FIELDS.map((field) => [field, null])) as Record<(typeof FILL_FIELDS)[number], null>),
  id: "c1",
  name: "Velan Stores",
  tags: [],
  oldBills: [],
  stateCode: "33",
  ...values,
});

const check = (rows: ReturnType<typeof rowsOf>, customers: ExistingCustomer[] = [], updateExisting = false) =>
  checkRows(rows, matches, {
    existing: customers,
    updateExisting,
    today: new Date("2026-12-25T00:00:00Z"),
    defaultStateCode: "33",
    noteLine: (kind, numbers) => `${kind}: ${numbers}`,
  });

describe("readPhones", () => {
  it.each([
    ["98431 22345", ["+919843122345"], [], []],
    ["+91-98431-22345 / 9000001001", ["+919843122345", "+919000001001"], [], []],
    ["Ph: 9843122345 (Ravi)", ["+919843122345"], [], []],
    ["9843122345.0", ["+919843122345"], [], []],
    ["09843 122345", ["+919843122345"], [], []], // a mobile with a 0 in front, not an area code
    ["0421-2234567", [], ["0421-2234567"], []],
    ["4212234567", [], ["4212234567"], []],
    ["080-25551234", [], ["080-25551234"], []], // looks like a mobile without the dash
    ["2234567", [], ["2234567"], []],
    ["9843122345, 044 2812 0000", ["+919843122345"], ["044 2812 0000"], []],
    ["984312234", [], [], ["984312234"]],
    ["ask Ravi", [], [], ["ask Ravi"]],
  ])("%s", (cell, mobiles, landlines, bad) => {
    expect(readPhones(cell)).toEqual({ mobiles, landlines, bad });
  });
});

describe("stateCodeFromText", () => {
  it.each([
    ["Tamil Nadu", "33"], ["TAMILNADU", "33"], ["tn", "33"], ["33", "33"], ["33-Tamil Nadu", "33"], ["தமிழ்நாடு", "33"], ["Keralam", "32"],
    ["Pondicherry", "34"], ["Jammu & Kashmir", "01"], ["1", "01"], ["Andhra Pradesh", "37"], ["Kerela", null], ["99", null], ["", null],
  ])("%s → %s", (text, code) => {
    expect(stateCodeFromText(text)).toBe(code);
  });
});

describe("checkRows", () => {
  it("adds a good row, cleaned up", () => {
    const [row] = check(
      rowsOf({ name: " Annai  Garments ", phone: "9843122345", gstin: "URP", pincode: "641 601", state: "TN", creditLimit: "Rs. 2,00,000.00 Dr", creditDays: "30 Days", tags: "Wholesale; Export", email: "N/A", notes: "-" }),
    );
    expect(row.status).toBe("add");
    expect(row.messages).toEqual([]);
    expect(row.data).toMatchObject({
      name: "Annai Garments", phone: "+919843122345", gstin: null, pincode: "641601", stateCode: "33", creditDays: 30,
      tags: ["Wholesale", "Export"], email: null, notes: null,
    });
    expect(row.data?.creditLimit?.toFixed(2)).toBe("200000.00");
  });

  it("moves a landline and extra numbers to the notes, with a warning", () => {
    const [row] = check(rowsOf({ name: "A", phone: "0421-2234567 / 9843122345 / 9000001001", notes: "Pays by cheque" }));
    expect(row.data).toMatchObject({ phone: "+919843122345", notes: "Pays by cheque\nlandline: 0421-2234567\nother: 9000001001" });
    expect(row.messages).toEqual([
      { kind: "landlineMoved", number: "0421-2234567" },
      { kind: "extraPhones", numbers: "9000001001" },
    ]);
  });

  it("names every problem of a row", () => {
    const [row, noName] = check(
      rowsOf({ name: "A", phone: "98431", gstin: "33AAKFS4821M1Z9", pincode: "6820", state: "Kerela" }, { phone: "9843122345" }),
    );
    expect(row.status).toBe("problem");
    expect(row.messages).toEqual([
      { kind: "unknownState", value: "Kerela" },
      { kind: "field", field: "phone", error: "invalidPhone" },
      { kind: "field", field: "gstin", error: "invalidGstin" },
      { kind: "field", field: "pincode", error: "invalidPincode" },
    ]);
    expect(noName.messages).toEqual([{ kind: "field", field: "name", error: "required" }]);
  });

  it("lets the GSTIN decide the state", () => {
    const [row] = check(rowsOf({ name: "A", gstin: "29AAGCK1234M1ZB", state: "somewhere" }));
    expect(row.data?.stateCode).toBe("29");
  });

  it("keeps the first of two rows for the same customer, but not a first row with a problem", () => {
    const rows = check(
      rowsOf(
        { name: "A", phone: "9843122345", pincode: "1" },
        { name: "A", phone: "9843122345" },
        { name: "A again", whatsappPhone: "98431 22345" },
        { name: "No number" },
        { name: "no  NUMBER" },
      ),
    );
    expect(rows.map((row) => row.status)).toEqual(["problem", "add", "skip", "add", "skip"]);
    expect(rows[2].messages).toEqual([{ kind: "duplicateInFile", row: 3 }]);
    expect(rows[4].messages).toEqual([{ kind: "duplicateInFile", row: 5 }]);
    expect(summarize(rows)).toEqual({ add: 2, fill: 0, skip: 2, problem: 1 });
  });

  it("skips customers who are already there: by mobile, GSTIN, or name when there is nothing else", () => {
    const customers = [
      existing({ id: "c1", whatsappPhone: "+919843122345" }),
      existing({ id: "c2", name: "Garden City", gstin: "29AAGCK1234M1ZB", stateCode: "29" }),
      existing({ id: "c3", name: "Plain Name", phone: "+919000001001" }),
    ];
    const rows = check(
      rowsOf({ name: "X", phone: "9843122345" }, { name: "Y", gstin: "29AAGCK1234M1ZB" }, { name: "plain name" }, { name: "Plain Name", phone: "9000001002" }),
      customers,
    );
    expect(rows.map((row) => row.status)).toEqual(["skip", "skip", "skip", "add"]);
    expect(rows[0].messages).toEqual([{ kind: "existsSkipped", name: "Velan Stores", reason: "phone" }]);
    expect(rows[1].messages).toEqual([{ kind: "existsSkipped", name: "Garden City", reason: "gstin" }]);
    expect(rows[2].messages).toEqual([{ kind: "existsSkipped", name: "Plain Name", reason: "name" }]);
  });

  it("fills only empty fields, and adds tags up to the limit", () => {
    const customer = existing({ phone: "+919843122345", city: "Erode", tags: ["Retail", "a", "b", "c"] });
    const [row] = check(
      rowsOf({ name: "Other name", phone: "9843122345", city: "Salem", address: "14, Brough Road", creditLimit: "0", tags: "retail, New, Too many" }),
      [customer],
      true,
    );
    expect(row.status).toBe("fill");
    expect(row.fill?.customerId).toBe("c1");
    expect(Object.keys(row.fill?.values ?? {})).toEqual(["address", "creditLimit"]);
    expect(row.fill?.tags).toEqual(["New"]);
  });

  it("doesn't fill a GSTIN of another state, and says when there is nothing to fill in", () => {
    const customer = existing({ phone: "+919843122345" });
    const [row] = check(rowsOf({ name: "V", phone: "9843122345", gstin: "29AAGCK1234M1ZB" }), [customer], true);
    expect(row.status).toBe("skip");
    expect(row.messages).toEqual([
      { kind: "existsNothing", name: "Velan Stores", reason: "phone" },
      { kind: "gstinOtherState", name: "Velan Stores" },
    ]);
  });

  it("fills one customer from one row only", () => {
    const customer = existing({ phone: "+919843122345", gstin: "33AAFFS5678K1ZP" });
    const rows = check(
      rowsOf({ name: "V", phone: "9843122345", city: "Erode" }, { name: "V", gstin: "33AAFFS5678K1ZP", city: "Salem" }),
      [customer],
      true,
    );
    expect(rows.map((row) => row.status)).toEqual(["fill", "skip"]);
    expect(rows[1].messages).toEqual([{ kind: "duplicateInFile", row: 2 }]);
  });
});

describe("old dues", () => {
  const due = (values: Partial<Record<ImportFieldKey, string>>) => {
    const [row] = check(rowsOf({ name: "Velan Stores", ...values }));
    return { due: row.due, kinds: row.messages.map((message) => (message.kind === "field" ? message.field : message.kind)) };
  };
  it("reads amount, date and bill number", () => {
    expect(due({ oldDue: "Rs. 45,000.50 Dr", oldDueDate: "15-02-2026", oldDueBill: "512" })).toEqual({
      due: { amount: "45000.50", date: "2026-02-15", number: "512" },
      kinds: [],
    });
    expect(due({ oldDue: "45000" })).toEqual({ due: { amount: "45000.00", date: "2026-12-25", number: null }, kinds: ["oldDueNoDate"] });
  });
  it("leaves out nothing, zero and money the customer paid in advance", () => {
    for (const oldDue of ["", "-", "0.00"]) expect(due({ oldDue, oldDueDate: "15-02-2026" })).toEqual({ due: undefined, kinds: [] });
    for (const oldDue of ["5,000.00 Cr", "-5000", "(5000)"]) expect(due({ oldDue })).toEqual({ due: undefined, kinds: ["oldDueCredit"] });
  });
  it("stops at what can't be read", () => {
    expect(due({ oldDue: "some" }).kinds).toEqual(["oldDue"]);
    expect(due({ oldDue: "100", oldDueDate: "02/15/2026" }).kinds).toEqual(["oldDueDate"]);
    expect(due({ oldDue: "100", oldDueDate: "26-12-2026" }).kinds).toEqual(["oldDueDate"]);
    expect(due({ oldDue: "100", oldDueBill: "x".repeat(21) }).kinds).toEqual(["oldDueBill"]);
  });
  it("adds a bill to a customer who is there, once", () => {
    const row = rowsOf({ name: "Velan Stores", oldDue: "100", oldDueDate: "15-02-2026", oldDueBill: "7" });
    const bill = { number: "7", date: "2026-02-15", amount: "100.00" };
    expect(check(row, [existing({})])[0]).toMatchObject({ status: "skip" });
    expect(check(row, [existing({})], true)[0]).toMatchObject({ status: "fill", due: { number: "7" }, fill: { customerId: "c1", values: {} } });
    expect(check(row, [existing({ oldBills: [bill] })], true)[0]).toMatchObject({ status: "skip", messages: [{ kind: "existsNothing" }, { kind: "oldDueThere" }] });
    const noNumber = rowsOf({ name: "Velan Stores", oldDue: "100", oldDueDate: "15-02-2026" });
    expect(check(noNumber, [existing({ oldBills: [{ ...bill, number: "OLD-0001" }] })], true)[0].status).toBe("skip");
  });
});
