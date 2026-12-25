import type { SheetRow } from "@/features/imports/read-file";
import { stateCodeFromText } from "@/features/imports/state-name";
import type { ColumnMatches } from "@/features/imports/match-columns";
import { readDay } from "@/features/imports/day";
import { cleanAmount, readCells, type CheckedRow } from "@/features/imports/rows";
import { OLD_NUMBER_MAX, oldDueDateProblem } from "@/features/invoices/schemas";
import { toISODate } from "@/lib/dates";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import { formatMoney, parseAmount, toDec } from "@/lib/money";
import { normalizeIndianMobile } from "@/lib/phone";
import { nameKey, singleSpaces } from "@/lib/text";
import { err, fieldErrorsOf } from "@/lib/validation";
import { IMPORT_FIELD_KEYS, type ImportFieldKey } from "./import-fields";
import { customerSchema, MAX_TAGS, type CustomerField, type CustomerInput } from "./schemas";

// Decides what an import does with each row of the file: add, fill in, skip or leave out.
// No database and no translations here, so it is easy to test (import-rows.test.ts).

/** Something to tell about a row. The screen turns it into a sentence (import-check.ts). */
export type RowMessage =
  /** A form rule was broken; `error` is a key from `errors.*`, with its parameters. */
  | { kind: "field"; field: ImportFieldKey; error: string }
  | { kind: "unknownState"; value: string }
  | { kind: "landlineMoved"; number: string }
  | { kind: "extraPhones"; numbers: string }
  | { kind: "duplicateInFile"; row: number }
  | { kind: "existsSkipped" | "existsFill" | "existsNothing"; name: string; reason: MatchReason }
  | { kind: "gstinOtherState"; name: string }
  | { kind: "oldDue"; amount: string }
  | { kind: "oldDueNoDate"; amount: string }
  /** "Cr": the customer paid in advance. That isn't a due, so it isn't taken over. */
  | { kind: "oldDueCredit"; amount: string }
  | { kind: "oldDueThere"; amount: string };

export type MatchReason = "phone" | "gstin" | "name";

/** A customer who is already there, with what an import may fill in. */
export type ExistingCustomer = {
  id: string;
  name: string;
  tags: string[];
  /** Their bills from before the app that count. */
  oldBills: { number: string; date: string; amount: string }[];
} & Record<FillField, string | null>;

/** Columns an import may fill in when they are empty: everything but the name. */
export const FILL_FIELDS = [
  "phone",
  "contactPerson",
  "whatsappPhone",
  "email",
  "gstin",
  "address",
  "city",
  "pincode",
  "stateCode",
  "creditLimit",
  "creditDays",
  "notes",
] as const satisfies readonly CustomerField[];
export type FillField = (typeof FILL_FIELDS)[number];

export type RowFill = {
  customerId: string;
  name: string;
  values: Partial<Pick<CustomerInput, FillField>>;
  tags: string[];
};

/** An old bill from the file. */
export type RowDue = { amount: string; date: string; number: string | null };

export type CheckedCustomer = CheckedRow<RowMessage> & {
  /** With "add" or "fill": what they still have to pay from before the app. */
  due?: RowDue;
  /** For "add". */
  data?: CustomerInput;
  /** For "fill". */
  fill?: RowFill;
};

export type CheckOptions = {
  existing: ExistingCustomer[];
  /** "Update customers I already have" is ticked. */
  updateExisting: boolean;
  today: Date;
  /** The company's state, for rows without a state or GSTIN. */
  defaultStateCode: string;
  /** The line added to Notes for numbers that don't fit a mobile field, in the user's language. */
  noteLine: (kind: "landline" | "other", numbers: string) => string;
};

const tagKey = (tag: string) => tag.toLocaleLowerCase("en-IN");

/**
 * A landline, with its area code ("0421-2234567", "080 2555 1234", "4212234567") or without ("2234567").
 * Area codes that start with 6, 7 or 8 look like mobiles, so those count only when written apart
 * ("080-25551234"); "09843 122345" is a mobile with a 0 in front.
 */
function isLandline(text: string): boolean {
  let digits = text.replace(/\D/g, "");
  if (digits.length === 11 && /^\(?0[6-8]\d{1,2}\)?[\s-]+[2-6][\d\s-]+$/.test(text)) return true;
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[1-5]\d{9}$/.test(digits) || /^[2-6]\d{5,7}$/.test(digits);
}

/** Splits "98431 22345 / 0421-2234567" into its mobiles and landlines; `bad` is what is neither. */
export function readPhones(cell: string): { mobiles: string[]; landlines: string[]; bad: string[] } {
  const out = { mobiles: [] as string[], landlines: [] as string[], bad: [] as string[] };
  for (const part of cell.split(/[,;/|&\n]|\bor\b|\band\b/i)) {
    // "Ph: 98431 22345", "98431 22345 (Ravi)", "9843122345.0"
    const text = part.replace(/^[^\d+(]+/, "").replace(/\D+$/, "").replace(/\.0+$/, "");
    if (!text) {
      if (part.trim()) out.bad.push(part.trim());
      continue;
    }
    if (isLandline(text)) out.landlines.push(text);
    else {
      const mobile = normalizeIndianMobile(text);
      if (!mobile) out.bad.push(part.trim());
      else if (!out.mobiles.includes(mobile)) out.mobiles.push(mobile);
    }
  }
  return out;
}

/** "30 Days" → "30" */
const cleanDays = (text: string) => text.replace(/\s*(days?|நாட்கள்|நாள்)\.?$/i, "").trim();

/** The three columns about an old bill. */
function readDue(cells: Record<ImportFieldKey, string>, today: Date): { due: RowDue | null; problems: RowMessage[]; messages: RowMessage[] } {
  const none = { due: null, problems: [], messages: [] };
  const cleaned = cleanAmount(cells.oldDue);
  if (cleaned === "") return none;
  const amount = parseAmount(cleaned.replace(/^-|^\((.*)\)$/, "$1"));
  if (!amount) return { ...none, problems: [{ kind: "field", field: "oldDue", error: err("invalidAmount") }] };
  if (amount.isZero()) return none;
  const text = formatMoney(amount);
  if (/^[-(]/.test(cleaned) || /\bcr\.?$/i.test(cells.oldDue)) return { ...none, messages: [{ kind: "oldDueCredit", amount: text }] };

  const date = cells.oldDueDate ? readDay(cells.oldDueDate) : today;
  const dateProblem = date ? oldDueDateProblem(date, today) : err("invalidDay");
  const number = cells.oldDueBill || null;
  const problems: RowMessage[] = [
    ...(dateProblem ? [{ kind: "field", field: "oldDueDate", error: dateProblem } as const] : []),
    ...(number && number.length > OLD_NUMBER_MAX ? [{ kind: "field", field: "oldDueBill", error: err("tooLong") } as const] : []),
  ];
  if (!date || problems.length > 0) return { ...none, problems };
  return {
    due: { amount: amount.toFixed(2), date: toISODate(date), number },
    problems: [],
    messages: [{ kind: cells.oldDueDate ? "oldDue" : "oldDueNoDate", amount: text }],
  };
}

/** Is this bill there already? By its number, or without one by day and amount. */
const hasBill = (customer: ExistingCustomer, due: RowDue): boolean =>
  customer.oldBills.some((bill) =>
    due.number ? bill.number === due.number : bill.date === due.date && toDec(bill.amount).equals(toDec(due.amount)),
  );

/** One row on its own: cleaned up and checked with the same rules as the customer form. */
function checkCells(
  cells: Record<ImportFieldKey, string>,
  options: CheckOptions,
): { data: CustomerInput; due: RowDue | null; hasState: boolean; messages: RowMessage[] } | { data: null; messages: RowMessage[] } {
  const old = readDue(cells, options.today);
  const problems: RowMessage[] = [];
  const messages: RowMessage[] = [];

  const main = readPhones(cells.phone);
  const chat = readPhones(cells.whatsappPhone);
  const landlines = [...new Set([...main.landlines, ...chat.landlines])];
  const phone = main.mobiles[0] ?? null;
  const whatsappPhone = chat.mobiles[0] ?? null;
  const others = [...new Set([...main.mobiles.slice(1), ...chat.mobiles.slice(1)])].filter(
    (number) => number !== phone && number !== whatsappPhone,
  );
  const notes = [cells.notes];
  if (landlines.length > 0) {
    const number = landlines.join(", ");
    notes.push(options.noteLine("landline", number));
    messages.push({ kind: "landlineMoved", number });
  }
  if (others.length > 0) {
    const numbers = others.map((number) => number.slice(3)).join(", ");
    notes.push(options.noteLine("other", numbers));
    messages.push({ kind: "extraPhones", numbers });
  }

  const gstin = /^(urp|unregistered|unregistered dealer|0)$/i.test(cells.gstin) ? "" : cells.gstin;
  const stateFromGstin = isValidGstin(cleanGstin(gstin));
  const stateCode = cells.state ? stateCodeFromText(cells.state) : null;
  // The GSTIN decides the state, so a state we can't read only matters without one.
  if (cells.state && !stateCode && !stateFromGstin) problems.push({ kind: "unknownState", value: cells.state });

  const parsed = customerSchema.safeParse({
    name: singleSpaces(cells.name),
    phone: main.bad[0] ?? phone ?? "",
    contactPerson: singleSpaces(cells.contactPerson),
    whatsappPhone: chat.bad[0] ?? whatsappPhone ?? "",
    email: cells.email,
    gstin,
    address: cells.address,
    city: singleSpaces(cells.city),
    pincode: cells.pincode.replace(/\s/g, ""),
    stateCode: stateCode ?? options.defaultStateCode,
    creditLimit: cleanAmount(cells.creditLimit),
    creditDays: cleanDays(cells.creditDays),
    tags: cells.tags.replace(/[;|\n]/g, ","),
    notes: notes.filter(Boolean).join("\n"),
  });
  if (!parsed.success) {
    for (const [field, error] of Object.entries(fieldErrorsOf(parsed.error))) {
      problems.push({ kind: "field", field: field === "stateCode" ? "state" : (field as ImportFieldKey), error });
    }
  }
  problems.push(...old.problems);
  if (problems.length > 0 || !parsed.success) return { data: null, messages: problems };
  messages.push(...old.messages);
  return { data: parsed.data, due: old.due, hasState: stateCode !== null || parsed.data.gstin !== null, messages };
}

/** What identifies a customer: their mobiles and GSTIN, or, when they have neither, their name. */
function keysOf(customer: { name: string; phone: string | null; whatsappPhone: string | null; gstin: string | null }) {
  const keys: { key: string; reason: MatchReason }[] = [];
  for (const phone of [customer.phone, customer.whatsappPhone]) {
    if (phone) keys.push({ key: phone, reason: "phone" });
  }
  if (customer.gstin) keys.push({ key: customer.gstin, reason: "gstin" });
  if (keys.length === 0) keys.push({ key: `name:${nameKey(customer.name)}`, reason: "name" });
  return keys;
}

/** What the row can add to a customer without changing anything that is there. */
function fillFor(
  customer: ExistingCustomer,
  data: CustomerInput,
  hasState: boolean,
): { fill: RowFill | null; gstinOtherState: boolean } {
  const values: RowFill["values"] = {};
  let gstinOtherState = false;
  for (const field of FILL_FIELDS) {
    const value = data[field];
    if (value === null || (customer[field] ?? "") !== "") continue;
    if (field === "stateCode" && !hasState) continue; // only the company's own state: not from the file
    if (field === "phone" && value === customer.whatsappPhone) continue;
    if (field === "whatsappPhone" && value === (customer.phone ?? data.phone)) continue;
    if (field === "gstin" && customer.stateCode && customer.stateCode !== data.stateCode) {
      gstinOtherState = true; // a GSTIN must agree with the state, and the state is not overwritten
      continue;
    }
    Object.assign(values, { [field]: value });
  }
  const known = new Set(customer.tags.map(tagKey));
  const room = Math.max(0, MAX_TAGS - customer.tags.length);
  const tags = data.tags.filter((tag) => !known.has(tagKey(tag))).slice(0, room);
  const useful = Object.keys(values).length > 0 || tags.length > 0;
  return { fill: useful ? { customerId: customer.id, name: customer.name, values, tags } : null, gstinOtherState };
}

export function checkRows(
  rows: readonly SheetRow[],
  matches: ColumnMatches<ImportFieldKey>,
  options: CheckOptions,
): CheckedCustomer[] {
  const existing = new Map<string, { customer: ExistingCustomer; reason: MatchReason }>();
  for (const customer of options.existing) {
    const entry = (key: string, reason: MatchReason) => {
      if (!existing.has(key)) existing.set(key, { customer, reason });
    };
    for (const { key, reason } of keysOf(customer)) entry(key, reason);
    // A row with only a name is compared with every name, also of customers who have a mobile.
    entry(`name:${nameKey(customer.name)}`, "name");
  }
  const seenInFile = new Map<string, number>();
  const usedCustomers = new Map<string, number>();

  return rows.map((sheetRow): CheckedCustomer => {
    const { row } = sheetRow;
    const cells = readCells(sheetRow, IMPORT_FIELD_KEYS, matches);
    const checked = checkCells(cells, options);
    const name = singleSpaces(cells.name);
    if (!checked.data) return { row, name, status: "problem", messages: checked.messages };

    const { data, due, messages } = checked;
    const keys = keysOf(data);
    const firstRow = keys.map(({ key }) => seenInFile.get(key)).find((found) => found !== undefined);
    if (firstRow !== undefined) {
      return { row, name, status: "skip", messages: [{ kind: "duplicateInFile", row: firstRow }] };
    }
    for (const { key } of keys) seenInFile.set(key, row);

    const match = keys.map(({ key }) => existing.get(key)).find((found) => found !== undefined);
    // The old dues are added up above the list; a new customer with one is nothing to look at.
    if (!match) return { row, name, status: "add", messages: messages.filter(({ kind }) => kind !== "oldDue"), data, ...(due ? { due } : {}) };

    const { customer, reason } = match;
    const usedBy = usedCustomers.get(customer.id);
    if (usedBy !== undefined) return { row, name, status: "skip", messages: [{ kind: "duplicateInFile", row: usedBy }] };
    usedCustomers.set(customer.id, row);
    const exists = (kind: "existsSkipped" | "existsFill" | "existsNothing"): RowMessage => ({ kind, name: customer.name, reason });
    if (!options.updateExisting) return { row, name, status: "skip", messages: [exists("existsSkipped")] };

    const { fill, gstinOtherState } = fillFor(customer, data, checked.hasState);
    const there = due !== null && hasBill(customer, due);
    const about: RowMessage[] = [
      ...(gstinOtherState ? [{ kind: "gstinOtherState", name: customer.name } as const] : []),
      ...(there ? [{ kind: "oldDueThere", amount: formatMoney(due.amount) } as const] : messages.filter(({ kind }) => kind.startsWith("oldDue"))),
    ];
    const add = due && !there ? { due } : {};
    if (!fill && !add.due) return { row, name, status: "skip", messages: [exists("existsNothing"), ...about] };
    return {
      row,
      name,
      status: "fill",
      messages: [...(fill ? [exists("existsFill")] : []), ...about],
      // Only an old bill to add: nothing to fill in, but the bill has to find its customer.
      fill: fill ?? { customerId: customer.id, name: customer.name, values: {}, tags: [] },
      ...add,
    };
  });
}
