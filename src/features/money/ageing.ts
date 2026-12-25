import { addDays, daysBetween } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";

// How old open bills are, and what a reminder asks for (plans/09-payments.md, Q2 and default 12).

/** The four parts of the bar, counted from the bill date: 0 to 30 days, 31 to 60, 61 to 90, more than 90. */
export const AGES = ["30", "60", "90", "old"] as const;
export type Age = (typeof AGES)[number];

export function ageOf(invoiceDate: Date, today: Date): Age {
  const days = daysBetween(invoiceDate, today);
  if (days <= 30) return "30";
  if (days <= 60) return "60";
  return days <= 90 ? "90" : "old";
}

/** The first bill date of the first three parts, for the database. */
export const ageStarts = (today: Date) => [30, 60, 90].map((days) => addDays(today, -days)) as [Date, Date, Date];

type Bill = { dueDate: Date; balanceDue: MoneyValue };

const byDueDate = (a: Bill, b: Bill) => a.dueDate.getTime() - b.dueDate.getTime();
export const sumOf = (bills: readonly Pick<Bill, "balanceDue">[]): Dec =>
  bills.reduce((total, { balanceDue }) => total.plus(toDec(balanceDue)), new D(0));

/** What to ask for: the overdue bills, or all open ones when none is. Null when nothing is open. */
export function askFor<B extends Bill>(
  bills: readonly B[],
  today: Date,
): { bills: B[]; amount: Dec; dueDate: Date; overdue: boolean } | null {
  const late = bills.filter(({ dueDate }) => dueDate < today);
  const wanted = (late.length > 0 ? late : [...bills]).toSorted(byDueDate);
  if (wanted.length === 0) return null;
  return { bills: wanted, amount: sumOf(wanted), dueDate: wanted[0].dueDate, overdue: late.length > 0 };
}

/** A customer can see this bill: we gave it to them, or it is from before the app. */
export const buyerHas = ({ kind, givenAt }: { kind: "TAX_INVOICE" | "OPENING_BALANCE"; givenAt: Date | null }): boolean =>
  kind === "OPENING_BALANCE" || givenAt !== null;
