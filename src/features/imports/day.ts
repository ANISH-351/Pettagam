import { parseISODate } from "@/lib/dates";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const two = (n: string | number) => String(n).padStart(2, "0");

/**
 * A date from a file, day first as in India: "31-12-2026", "31/12/26", "31.12.2026", "31-Dec-26",
 * "2026-12-31". Anything else is null: a date like 12/31/26 shows that the file has the month first,
 * and then 03/04/26 would be read wrong without anybody noticing.
 */
export function readDay(text: string): Date | null {
  const day = text.trim().replace(/[T\s]+\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*([ap]m|z)?$/i, "");
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(day);
  if (iso) return parseISODate(`${iso[1]}-${two(iso[2])}-${two(iso[3])}`);
  const parts = /^(\d{1,2})[-/.\s]+(\d{1,2}|[a-z]{3,9})[-/.,\s]+(\d{4}|\d{2})$/i.exec(day);
  if (!parts) return null;
  const [, d, m, y] = parts;
  const month = /^\d/.test(m) ? Number(m) : MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1;
  return month === 0 ? null : parseISODate(`${y.length === 2 ? `20${y}` : y}-${two(month)}-${two(d)}`);
}
