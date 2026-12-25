import { roundMoney, type MoneyValue } from "./money";

// The total of an invoice in words, the Indian way: lakh and crore. It stays in English on a Tamil
// invoice too (plans/08-invoices.md, default 20), so it isn't in the translation files.

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function words(n: number): string[] {
  if (n >= 1_00_00_000) return [...words(Math.floor(n / 1_00_00_000)), "Crore", ...words(n % 1_00_00_000)];
  if (n >= 1_00_000) return [...words(Math.floor(n / 1_00_000)), "Lakh", ...words(n % 1_00_000)];
  if (n >= 1000) return [...words(Math.floor(n / 1000)), "Thousand", ...words(n % 1000)];
  if (n >= 100) return [ONES[Math.floor(n / 100)], "Hundred", ...words(n % 100)];
  if (n >= 20) return [TENS[Math.floor(n / 10)], ...words(n % 10)];
  return n === 0 ? [] : [ONES[n]];
}

/** 149625.5 → "Rupees One Lakh Forty Nine Thousand Six Hundred Twenty Five and Fifty Paise Only" */
export function amountInWords(value: MoneyValue): string {
  const [rupees, paise] = roundMoney(value).toFixed(2).split(".").map(Number);
  const text = ["Rupees", ...(rupees === 0 ? ["Zero"] : words(rupees))];
  if (paise > 0) text.push("and", ...words(paise), "Paise");
  return [...text, "Only"].join(" ");
}
