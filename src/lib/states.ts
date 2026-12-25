// GST state codes. Names are shown through the translation files (`states.<code>`).

export const HOME_STATE_CODE = "33"; // Tamil Nadu

/** Codes offered in state pickers, in code order. */
export const STATE_CODES = [
  "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
  "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
  "21", "22", "23", "24", "26", "27", "29", "30", "31", "32",
  "33", "34", "35", "36", "37", "38", "97",
] as const;

/**
 * Older codes that can still appear in existing GSTINs: 25 (Daman and Diu, merged into 26 in 2020)
 * and 28 (Andhra Pradesh before the 2014 split; now 37).
 */
export const LEGACY_STATE_CODES = ["25", "28"] as const;

export type StateCode = (typeof STATE_CODES)[number] | (typeof LEGACY_STATE_CODES)[number];

const ALL_CODES = new Set<string>([...STATE_CODES, ...LEGACY_STATE_CODES]);

export function isStateCode(code: string | null | undefined): code is StateCode {
  return !!code && ALL_CODES.has(code);
}
