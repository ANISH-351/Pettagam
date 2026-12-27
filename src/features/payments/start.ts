import "server-only";
import { NO_CHEQUE } from "@/features/cheques/schemas";
import { getDocCustomer } from "@/features/documents/queries";
import { toISODate, todayIST } from "@/lib/dates";
import type { AppContext } from "@/server/auth/current-user";
import type { PaymentStart } from "./components/payment-form";
import { billsOfCancelled, customerBills, type PaymentDetail } from "./queries";

/** What the payment form starts from: nothing, a customer, an invoice, or a cancelled receipt. */
export async function newStart(
  { db }: AppContext,
  { customerId, invoiceId, again, byCheque = false }: { customerId?: string; invoiceId?: string; again?: PaymentDetail | null; byCheque?: boolean },
): Promise<PaymentStart> {
  const today = todayIST();
  const wanted = again?.customerId ?? customerId;
  const customer = wanted ? await getDocCustomer(db, wanted, true) : null;
  const [money, ticked] = await Promise.all([
    customer ? customerBills(db, customer.id, today) : null,
    again ? billsOfCancelled(db, again.id) : null,
  ]);
  const amount = (value: PaymentDetail["amount"] | undefined) => (value && !value.isZero() ? value.toFixed(2) : "");
  return {
    // The bills are part of it: a form nobody typed in yet shows what is open now.
    stamp: JSON.stringify([
      toISODate(today),
      customer?.id,
      invoiceId,
      again?.id,
      byCheque,
      money?.bills.map((bill) => [bill.id, bill.left]),
      money?.held,
      money?.cheques,
    ]),
    customer,
    money,
    first: invoiceId ?? null,
    ticked,
    again: again?.id ?? null,
    values: {
      amount: amount(again?.amount),
      paymentDate: toISODate(again?.paymentDate ?? today),
      mode: again?.mode ?? (byCheque ? "CHEQUE" : ""),
      reference: again?.reference ?? "",
      note: again?.note ?? "",
      tdsAmount: amount(again?.tdsAmount),
      discountAmount: amount(again?.discountAmount),
      ...(again?.cheque
        ? {
            chequeNumber: again.cheque.chequeNumber,
            bankName: again.cheque.bankName,
            chequeDate: toISODate(again.cheque.chequeDate),
          }
        : NO_CHEQUE),
    },
  };
}
