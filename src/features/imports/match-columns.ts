import type { SheetRow } from "./read-file";

/** One of our fields that a column of the file can fill. */
export type ImportField<K extends string = string> = {
  key: K;
  /** Headings that mean this field, best first: "Mobile" wins over "Phone" when a file has both. */
  headings: readonly string[];
  /** Words that make a longer heading something else: "Purchase rate" is not the rate. */
  avoid?: readonly string[];
  required?: boolean;
};

/** Which column (0 = A) holds each field; null = not in the file. */
export type ColumnMatches<K extends string = string> = Record<K, number | null>;

/**
 * "GSTIN/UIN" → "gstin uin", "Mobile No." → "mobile no", "Rate %" → "rate percent" (not the same as
 * "Rate"). Tamil vowel signs count as letters (\p{M}).
 */
export function normalizeHeading(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("%", " percent ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

const squash = (heading: string) => heading.replaceAll(" ", "");

/**
 * Finds a column for each field: first headings that are exactly one of ours ("PinCode" = "Pin Code"),
 * then headings that contain one as whole words ("Customer Mobile Number"), longest first.
 */
export function matchColumns<K extends string>(
  headers: readonly string[],
  fields: readonly ImportField<K>[],
): ColumnMatches<K> {
  const matches = Object.fromEntries(fields.map((field) => [field.key, null])) as ColumnMatches<K>;
  const normalized = headers.map(normalizeHeading);
  const taken = new Set<number>();
  const take = (key: K, column: number) => {
    matches[key] = column;
    taken.add(column);
  };

  for (const field of fields) {
    for (const heading of field.headings) {
      const wanted = squash(normalizeHeading(heading));
      const column = normalized.findIndex((header, i) => !taken.has(i) && header !== "" && squash(header) === wanted);
      if (column !== -1) {
        take(field.key, column);
        break;
      }
    }
  }

  const partial: { key: K; column: number; length: number }[] = [];
  for (const field of fields) {
    if (matches[field.key] !== null) continue;
    const isOther = (header: string) =>
      (field.avoid ?? []).some((word) => ` ${header} `.includes(` ${normalizeHeading(word)} `));
    for (const heading of field.headings) {
      const wanted = normalizeHeading(heading);
      if (wanted.length < 4) continue; // "no", "id" … would match anything
      normalized.forEach((header, column) => {
        if (!taken.has(column) && !isOther(header) && ` ${header} `.includes(` ${wanted} `)) {
          partial.push({ key: field.key, column, length: wanted.length });
        }
      });
    }
  }
  partial.sort((a, b) => b.length - a.length || a.column - b.column);
  for (const { key, column } of partial) {
    if (matches[key] === null && !taken.has(column)) take(key, column);
  }
  return matches;
}

/**
 * The row with the column headings. Tally and Busy put the company name, address and a report title
 * above it, so this is the row (of the first 20) where most columns match; else the first row that
 * has at least two filled cells.
 */
export function findHeaderRow(rows: readonly SheetRow[], fields: readonly ImportField[]): number {
  let best = -1;
  let bestCount = 0;
  rows.slice(0, 20).forEach((row, i) => {
    const count = Object.values(matchColumns(row.cells, fields)).filter((column) => column !== null).length;
    if (count > bestCount && (count >= 2 || row.cells.filter(Boolean).length === 1)) {
      best = i;
      bestCount = count;
    }
  });
  if (best !== -1) return best;
  const firstWide = rows.findIndex((row) => row.cells.filter(Boolean).length >= 2);
  return firstWide === -1 ? 0 : firstWide;
}

/** 0 → "A", 26 → "AA": the column letter Excel shows. */
export function columnLetter(index: number): string {
  let letters = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}
