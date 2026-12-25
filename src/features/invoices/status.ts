import type { InvoiceKind, InvoiceStatus } from "@/generated/prisma/enums";
import { daysBetween } from "@/lib/dates";
import { toDec, type MoneyValue } from "@/lib/money";

// Where an invoice stands (plans/08-invoices.md, Q1 and §3), used by the server actions and the screens.

export type InvoiceState = "CANCELLED" | "PAID" | "OVERDUE" | "PART_PAID" | "UNPAID";

type Standing = { status: InvoiceStatus; amountPaid: MoneyValue; balanceDue: MoneyValue; dueDate: Date };

/** Days past the due date with money still open; 0 = not overdue. On the day itself it isn't. */
export function daysOverdue({ status, balanceDue, dueDate }: Omit<Standing, "amountPaid">, today: Date): number {
  return status === "CANCELLED" || toDec(balanceDue).lessThanOrEqualTo(0) ? 0 : Math.max(0, daysBetween(dueDate, today));
}

export function invoiceState(invoice: Standing, today: Date): InvoiceState {
  if (invoice.status === "CANCELLED") return "CANCELLED";
  if (toDec(invoice.balanceDue).lessThanOrEqualTo(0)) return "PAID";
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
