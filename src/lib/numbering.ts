// Document numbers look like INV-2627-0001: prefix, financial year, then a running number
// that restarts every 1 April. Prefixes are at most 5 characters, which keeps an invoice number
// inside GST's 16-character limit even after number 9999.

export const PREFIX_PATTERN = /^[A-Z][A-Z0-9]{0,4}$/;

export function formatDocNumber(prefix: string, financialYear: string, n: number): string {
  return `${prefix}-${financialYear}-${String(n).padStart(4, "0")}`;
}

/** "INV-2627-0042" → { prefix: "INV", financialYear: "2627", n: 42 } */
export function parseDocNumber(
  number: string,
): { prefix: string; financialYear: string; n: number } | null {
  const match = /^([A-Z][A-Z0-9]{0,4})-(\d{4})-(\d{4,})$/.exec(number);
  if (!match) return null;
  return { prefix: match[1], financialYear: match[2], n: Number(match[3]) };
}

/** Upper-cases and trims what was typed into a prefix field. */
export function cleanPrefix(input: string): string {
  return input.trim().toUpperCase();
}
