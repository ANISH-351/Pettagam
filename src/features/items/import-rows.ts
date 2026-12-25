import type { Unit } from "@/generated/prisma/enums";
import type { ColumnMatches } from "@/features/imports/match-columns";
import type { SheetRow } from "@/features/imports/read-file";
import { cleanAmount, readCells, type CheckedRow } from "@/features/imports/rows";
import { expectedGarmentRate, GST_RATES, gstRateText, OLD_GST_RATES } from "@/lib/gst";
import { D, roundMoney, toDec } from "@/lib/money";
import { nameKey, singleSpaces } from "@/lib/text";
import { unitFromText } from "@/lib/units";
import { fieldErrorsOf } from "@/lib/validation";
import { ITEM_IMPORT_KEYS, type ItemImportKey } from "./import-fields";
import { cleanHsn, itemSchema, type ItemInput } from "./schemas";

// Decides what an import does with each row of the file: add, change, skip or leave out.
// No database and no translations here, so it is easy to test (import-rows.test.ts).

export type GstRate = (typeof GST_RATES)[number];

/** Something to tell about a row. import-check.ts turns it into a sentence. */
export type ItemMessage =
  /** A form rule was broken; `error` is a key from `errors.*`, with its parameters. */
  | { kind: "field"; field: ItemImportKey; error: string }
  | { kind: "unknownUnit"; value: string }
  | { kind: "oldGstRate"; rate: string }
  | { kind: "unknownGstRate"; value: string }
  | { kind: "duplicateInFile"; row: number }
  | { kind: "existsSkipped" }
  | { kind: "rateChange"; from: string | null; to: string }
  | { kind: "filledIn"; field: FillField; value: string }
  | { kind: "unitDiffers"; saved: Unit; file: Unit }
  | { kind: "gstDiffers"; saved: string; file: string }
  | { kind: "hsnZeroAdded"; from: string; to: string }
  | { kind: "garmentRate"; rate: string; expected: string };

/** Filled in only where the item has nothing. The rate is replaced; unit and GST rate never change. */
export const FILL_FIELDS = ["hsnCode", "category", "description"] as const satisfies readonly ItemImportKey[];
export type FillField = (typeof FILL_FIELDS)[number];
export type ChangeField = FillField | "defaultRate";

/** An item that is already there (not deleted). Rates as "185.00", GST as "5". */
export type ExistingItem = {
  id: string;
  name: string;
  unit: Unit;
  gstRate: string;
  defaultRate: string | null;
} & Record<FillField, string | null>;

/** What an import changes in an item: field → [old, new]. */
export type ItemChanges = Partial<Record<ChangeField, [string | null, string]>>;

export type CheckedItem = CheckedRow<ItemMessage> & {
  /** For "add". */
  data?: ItemInput;
  /** For "fill". */
  fill?: { itemId: string; name: string; changes: ItemChanges };
};

export type ItemCheckOptions = {
  existing: ExistingItem[];
  /** "Update items I already have" is ticked. */
  updateExisting: boolean;
  /** For rows of new items with an empty cell; null = such a row is left out. */
  defaultUnit: Unit | null;
  defaultGstRate: GstRate | null;
};

/**
 * "5", "5%", "GST 5%", "GST@18", or 0.05 (5% without its percent format). "Nil rated" and "Exempt" are 0, but a
 * bare "Nil" could also mean "nothing filled in", so that is for a person to decide.
 */
export function readGstRate(
  text: string,
): { kind: "rate"; rate: GstRate } | { kind: "old"; rate: string } | { kind: "unknown" } | { kind: "empty" } {
  const cell = singleSpaces(text);
  if (cell === "" || /^(-+|\.+|n\/?a|null|none)$/i.test(cell)) return { kind: "empty" };
  if (/^(nil[\s-]?rated|exempt(ed)?|zero[\s-]?rated)$/i.test(cell)) return { kind: "rate", rate: "0" };
  const match = /^(?:i?gst|tax|igst rate|gst rate|tax rate)?\s*[@:-]?\s*(\d+(?:\.\d+)?)\s*(%|percent|per cent)?(?:\s*i?gst)?$/i.exec(cell);
  if (!match) return { kind: "unknown" };
  let rate = new D(match[1]);
  if (!match[2] && rate.greaterThan(0) && rate.lessThan(1)) rate = rate.times(100);
  const found = GST_RATES.find((known) => rate.equals(known));
  if (found) return { kind: "rate", rate: found };
  const old = OLD_GST_RATES.find((known) => rate.equals(known));
  return old ? { kind: "old", rate: old } : { kind: "unknown" };
}

/** An HSN from a number cell has lost its first zero (902 → 0902): it is put back. */
export function readHsn(text: string): { code: string; from: string | null } {
  const cell = text.replace(/^(hsn|sac)(\s*\/\s*sac)?(\s*code)?\s*[:-]?\s*/i, "").trim();
  if (/^(\d{3}|\d{5}|\d{7})$/.test(cell)) return { code: `0${cell}`, from: cell };
  return { code: cleanHsn(cell), from: null };
}

/**
 * "₹1,250.00", "185/-", Tally's "185.00/Nos" (when it is the row's own unit), and 194.2500001 from a
 * formula, rounded to paise. 0 means "no rate": a price list full of zeros must not wipe out real rates.
 */
export function readRate(text: string, unit: Unit | null): string {
  let amount = cleanAmount(text);
  const per = /^(.*\d)\s*\/\s*([^\d/-].*)$/.exec(amount);
  if (per && unit !== null && unitFromText(per[2]) === unit) amount = per[1];
  const plain = amount.replace(/[,\s]/g, "");
  if (/^\d+\.\d{3,}$/.test(plain)) amount = roundMoney(plain).toFixed(2);
  return /^0+(\.0+)?$/.test(plain) ? "" : amount;
}

type ReadRow =
  | { data: null; problems: ItemMessage[] }
  | { data: ItemInput; unitInFile: Unit | null; gstInFile: GstRate | null; warnings: ItemMessage[] };

/** One row on its own: cleaned up and checked with the same rules as the item form. */
function readRow(
  cells: Record<ItemImportKey, string>,
  options: ItemCheckOptions,
  existing: ExistingItem | undefined,
): ReadRow {
  const problems: ItemMessage[] = [];
  const warnings: ItemMessage[] = [];

  const unitInFile = cells.unit ? unitFromText(cells.unit) : null;
  if (cells.unit && !unitInFile) problems.push({ kind: "unknownUnit", value: cells.unit });
  // A new price list often has only names and rates: for an item we know, the rest isn't needed.
  const unit = unitInFile ?? existing?.unit ?? options.defaultUnit;
  if (!cells.unit && !unit) problems.push({ kind: "field", field: "unit", error: "required" });

  const gst = readGstRate(cells.gstRate);
  const gstInFile = gst.kind === "rate" ? gst.rate : null;
  const gstRate = gstInFile ?? (existing ? (GST_RATES.find((rate) => rate === existing.gstRate) ?? "0") : options.defaultGstRate);
  if (gst.kind === "old") problems.push({ kind: "oldGstRate", rate: gst.rate });
  if (gst.kind === "unknown") problems.push({ kind: "unknownGstRate", value: cells.gstRate });
  if (gst.kind === "empty" && !gstRate) problems.push({ kind: "field", field: "gstRate", error: "required" });

  const hsn = readHsn(cells.hsnCode);
  if (hsn.from) warnings.push({ kind: "hsnZeroAdded", from: hsn.from, to: hsn.code });

  const parsed = itemSchema.safeParse({
    name: cells.name,
    unit: unit ?? "PCS", // reported above
    gstRate: gstRate ?? "0", // reported above
    defaultRate: readRate(cells.defaultRate, unit),
    hsnCode: hsn.code,
    category: cells.category,
    description: cells.description,
  });
  if (!parsed.success) {
    for (const [field, error] of Object.entries(fieldErrorsOf(parsed.error))) {
      problems.push({ kind: "field", field: field as ItemImportKey, error });
    }
  }
  if (problems.length > 0 || !parsed.success) {
    // In the order of the columns, so the messages read like the row.
    const place = (message: ItemMessage) =>
      message.kind === "field" ? ITEM_IMPORT_KEYS.indexOf(message.field) : message.kind === "unknownUnit" ? 2 : 3;
    return { data: null, problems: problems.sort((a, b) => place(a) - place(b)) };
  }
  return { data: parsed.data, unitInFile, gstInFile, warnings };
}

const garmentWarning = (item: Parameters<typeof expectedGarmentRate>[0]): ItemMessage[] => {
  const expected = expectedGarmentRate(item);
  return expected ? [{ kind: "garmentRate", rate: gstRateText(item.gstRate), expected }] : [];
};

/** What a row changes in an item that is already there, and what it leaves alone. */
function changesFor(
  item: ExistingItem,
  row: Extract<ReadRow, { data: ItemInput }>,
): { changes: ItemChanges; messages: ItemMessage[] } {
  const { data, unitInFile, gstInFile, warnings } = row;
  const changes: ItemChanges = {};
  const messages: ItemMessage[] = [];
  const otherUnit = unitInFile !== null && unitInFile !== item.unit;

  // A rate per kg must not end up on an item sold by the piece.
  if (data.defaultRate && !otherUnit && !(item.defaultRate && toDec(item.defaultRate).equals(data.defaultRate))) {
    const to = data.defaultRate.toFixed(2);
    changes.defaultRate = [item.defaultRate, to];
    messages.push({ kind: "rateChange", from: item.defaultRate, to });
  }
  for (const field of FILL_FIELDS) {
    const value = data[field];
    if (value === null || item[field]) continue;
    changes[field] = [null, value];
    messages.push({ kind: "filledIn", field, value });
    if (field === "hsnCode") messages.push(...warnings);
  }
  if (otherUnit) messages.push({ kind: "unitDiffers", saved: item.unit, file: unitInFile });
  if (gstInFile && gstInFile !== item.gstRate) messages.push({ kind: "gstDiffers", saved: item.gstRate, file: gstInFile });
  if (changes.defaultRate) {
    messages.push(
      ...garmentWarning({
        hsnCode: item.hsnCode ?? data.hsnCode,
        unit: item.unit,
        gstRate: item.gstRate,
        rate: changes.defaultRate[1],
      }),
    );
  }
  return { changes, messages };
}

export function checkItemRows(
  rows: readonly SheetRow[],
  matches: ColumnMatches<ItemImportKey>,
  options: ItemCheckOptions,
): CheckedItem[] {
  const existing = new Map<string, ExistingItem>();
  for (const item of options.existing) {
    if (!existing.has(nameKey(item.name))) existing.set(nameKey(item.name), item);
  }
  const seenInFile = new Map<string, number>();

  return rows.map((sheetRow): CheckedItem => {
    const { row } = sheetRow;
    const cells = readCells(sheetRow, ITEM_IMPORT_KEYS, matches, ["gstRate"]);
    const name = singleSpaces(cells.name);
    const key = nameKey(name);
    const item = existing.get(key);

    const read = readRow(cells, options, item);
    if (!read.data) return { row, name, status: "problem", messages: read.problems };

    const firstRow = seenInFile.get(key);
    if (firstRow !== undefined) return { row, name, status: "skip", messages: [{ kind: "duplicateInFile", row: firstRow }] };
    seenInFile.set(key, row);

    if (!item) {
      const { data, warnings } = read;
      const messages = [...warnings, ...garmentWarning({ ...data, rate: data.defaultRate })];
      return { row, name, status: "add", messages, data };
    }
    if (!options.updateExisting) return { row, name, status: "skip", messages: [{ kind: "existsSkipped" }] };

    const { changes, messages } = changesFor(item, read);
    // Nothing new and nothing odd: no message, or "Download my items" would list every unchanged item.
    if (Object.keys(changes).length === 0) return { row, name, status: "skip", messages };
    return { row, name, status: "fill", messages, fill: { itemId: item.id, name: item.name, changes } };
  });
}
