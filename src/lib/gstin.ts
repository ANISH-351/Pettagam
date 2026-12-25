import { isStateCode } from "./states";

// GSTIN: 2-digit state code + 10-character PAN + entity number + "Z" + check character.
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Upper-cases and removes spaces, so "33 aakfs4821m1z7" can be checked. */
export function cleanGstin(input: string): string {
  return input.replace(/\s/g, "").toUpperCase();
}

/** The check character for the first 14 characters (the GSTN's mod-36 method). */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const value = CHARSET.indexOf(first14[i]);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARSET[(36 - (sum % 36)) % 36];
}

export type GstinProblem = "format" | "state" | "checksum";

/** Returns null when the GSTIN is valid, otherwise what is wrong with it. */
export function gstinProblem(gstin: string): GstinProblem | null {
  if (!GSTIN_PATTERN.test(gstin)) return "format";
  if (!isStateCode(gstin.slice(0, 2))) return "state";
  if (gstinCheckChar(gstin.slice(0, 14)) !== gstin[14]) return "checksum";
  return null;
}

export function isValidGstin(gstin: string): boolean {
  return gstinProblem(gstin) === null;
}

/** "33AAKFS4821M1Z7" → "33" */
export function stateCodeFromGstin(gstin: string): string | null {
  return isValidGstin(gstin) ? gstin.slice(0, 2) : null;
}
