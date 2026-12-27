import type { InvoiceKind, InvoiceStatus, PaymentStatus } from "@/generated/prisma/enums";
import { daysBetween } from "@/lib/dates";
import { D, toDec, type Dec, type MoneyValue } from "@/lib/money";

// Where an invoice stands (plans/08-invoices.md, Q1 and §3), used by the server actions and the screens. One that is
// closed by a cheque the bank hasn't paid yet isn't "paid" (plans/10-cheques.md, default 23).

export type InvoiceState = "CANCELLED" | "PAID" | "CHEQUE" | "OVERDUE" | "PART_PAID" | "UNPAID";

/** What stands on an invoice; at least the part that is pending. */
type OnIt = { allocations: readonly { amount: MoneyValue; payment: { status: PaymentStatus } }[] };
type Standing = OnIt & { status: InvoiceStatus; amountPaid: MoneyValue; balanceDue: MoneyValue; dueDate: Date };

/** How much of what is paid came by cheques that haven't cleared. */
export const byCheque = ({ allocations }: OnIt): Dec =>
  allocations.reduce((sum, { amount, payment }) => (payment.status === "PENDING" ? sum.plus(toDec(amount)) : sum), new D(0));

/** Days past the due date with money still open; 0 = not overdue. On the day itself it isn't. */
export function daysOverdue({ status, balanceDue, dueDate }: Omit<Standing, "amountPaid" | "allocations">, today: Date): number {
  return status === "CANCELLED" || toDec(balanceDue).lessThanOrEqualTo(0) ? 0 : Math.max(0, daysBetween(dueDate, today));
}

export function invoiceState(invoice: Standing, today: Date): InvoiceState {
  if (invoice.status === "CANCELLED") return "CANCELLED";
  if (toDec(invoice.balanceDue).lessThanOrEqualTo(0)) return byCheque(invoice).isZero() ? "PAID" : "CHEQUE";
  if (daysOverdue(invoice, today) > 0) return "OVERDUE";
  return toDec(invoice.amountPaid).isZero() ? "UNPAID" : "PART_PAID";
}

/** Until the buyer has it, an invoice can be changed (Q1). Old bills have their own rule: no money on them yet. */
export function canChange(invoice: {
  kind: InvoiceKind;
  status: InvoiceStatus;
  givenAt: Date | null;
  amountPaid: MoneyValue;
}): boolean {
  if (invoice.status === "CANCELLED") return false;
  return invoice.kind === "OPENING_BALANCE" ? toDec(invoice.amountPaid).isZero() : invoice.givenAt === null;
}

/** Is it from an earlier month than today? Its GST return may be filed already (default 23). */
export const fromEarlierMonth = (invoiceDate: Date, today: Date): boolean =>
  invoiceDate.toISOString().slice(0, 7) < today.toISOString().slice(0, 7);

/**
 * The receipt that put TDS or a discount on this invoice. Until it is cancelled, the invoice stays as it is
 * (plans/09-payments.md, default 10).
 */
export const deductedBy = <P extends { tdsAmount: MoneyValue; discountAmount: MoneyValue }>(invoice: { allocations: readonly { payment: P }[] }): P | null =>
  invoice.allocations.find(({ payment }) => !toDec(payment.tdsAmount).isZero() || !toDec(payment.discountAmount).isZero())?.payment ?? null;
