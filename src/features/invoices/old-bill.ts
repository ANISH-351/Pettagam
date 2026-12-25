import type { Buyer } from "@/features/documents/document";
import { billTo } from "./document";

/**
 * A bill from before the app, as it is stored: only what is still open, without items or tax, so it never
 * counts as a sale (plans/08-invoices.md, default 25). Also used by the Excel import and the demo data.
 */
export function oldBill(bill: { number: string; invoiceDate: Date; dueDate: Date; amount: string; customer: Buyer }) {
  return {
    kind: "OPENING_BALANCE" as const,
    number: bill.number,
    invoiceDate: bill.invoiceDate,
    dueDate: bill.dueDate,
    ...billTo(bill.customer),
    subTotal: bill.amount,
    discountTotal: "0.00",
    taxableTotal: "0.00",
    cgstTotal: "0.00",
    sgstTotal: "0.00",
    igstTotal: "0.00",
    roundOff: "0.00",
    grandTotal: bill.amount,
    balanceDue: bill.amount,
  };
}
