import { toDec, type MoneyValue } from "./money";

// The address a UPI app understands: upi://pay?… (plans/09-payments.md §4). It stands in the QR code, behind
// "Pay by UPI", and in the test link. Built as in NPCI's linking specification: UPI ID, name, amount, INR, note.

/** The usual limit of one UPI payment, says the NPCI. Above it the bank details come first. */
export const UPI_LIMIT = 100_000;

export const aboveUpiLimit = (amount: MoneyValue): boolean => toDec(amount).greaterThan(UPI_LIMIT);

const NOTE_MAX = 50;

/** Some UPI apps stumble over other signs than these. Without any of them there is no note. */
const plainNote = (text: string) => text.replace(/[^A-Za-z0-9 .\-/]/g, " ").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX).trim();

export function upiAddress({
  upiId,
  name,
  amount,
  note,
}: {
  upiId: string;
  /** Who gets the money. */
  name: string;
  /** Left out, the payer types it. */
  amount?: MoneyValue | null;
  note?: string;
}): string {
  const parts: [string, string][] = [
    ["pa", upiId.trim()],
    ["pn", name.trim()],
  ];
  if (amount && !toDec(amount).isZero()) parts.push(["am", toDec(amount).toFixed(2)]);
  parts.push(["cu", "INR"]);
  const about = note && plainNote(note);
  if (about) parts.push(["tn", about]);
  // Spaces as %20 (URLSearchParams would write +), and the @ of the UPI ID as it is.
  return `upi://pay?${parts.map(([key, value]) => `${key}=${encodeURIComponent(value).replaceAll("%40", "@")}`).join("&")}`;
}
