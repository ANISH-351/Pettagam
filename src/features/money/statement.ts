import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { waitingCheques, type WaitingCheque } from "@/features/cheques/queries";
import { getSeller } from "@/features/documents/seller";
import type { Dec } from "@/lib/money";
import { todayIST } from "@/lib/dates";
import type { OpenLink } from "@/server/public-links";
import { createScopedClient, type ScopedDb } from "@/server/tenant";
import { askFor, buyerHas, sumOf } from "./ageing";
import { lastPayments } from "./queries";

// All open bills of a customer, as they are today: the page behind a reminder, and its PDF
// (plans/09-payments.md, default 20). Only bills the customer has already.

const billSelect = {
  id: true,
  kind: true,
  number: true,
  givenAt: true,
  invoiceDate: true,
  dueDate: true,
  grandTotal: true,
  balanceDue: true,
} satisfies Prisma.InvoiceSelect;

export type Statement = {
  customer: { id: string; name: string; contactPerson: string | null; address: string | null; city: string | null; pincode: string | null };
  today: Date;
  bills: Prisma.InvoiceGetPayload<{ select: typeof billSelect }>[];
  total: Dec;
  overdue: Dec;
  /** What the reminder asked for: the overdue bills, or all. */
  ask: Dec;
  lastPayment: { date: Date; amount: Dec } | null;
  /** Cheques of theirs that the bank hasn't paid yet, so that nobody pays twice. */
  cheques: WaitingCheque[];
};

export async function getStatement(db: ScopedDb, customerId: string): Promise<Statement | null> {
  const today = todayIST();
  const [customer, open, payments, cheques] = await Promise.all([
    db.customer.findUnique({
      where: { id: customerId },
      select: { id: true, name: true, contactPerson: true, address: true, city: true, pincode: true, deletedAt: true },
    }),
    db.invoice.findMany({
      where: { customerId, status: "ISSUED", balanceDue: { gt: 0 } },
      select: billSelect,
      orderBy: [{ invoiceDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    }),
    lastPayments(db, [customerId]),
    waitingCheques(db, customerId),
  ]);
  if (!customer || customer.deletedAt) return null;
  const bills = open.filter(buyerHas);
  const ask = askFor(bills, today);
  const total = sumOf(bills);
  return {
    customer,
    today,
    bills,
    total,
    overdue: sumOf(bills.filter((bill) => bill.dueDate < today)),
    ask: ask?.amount ?? total,
    lastPayment: payments.get(customerId) ?? null,
    cheques,
  };
}

/** What the buyer's link shows. */
export async function publicStatement(link: OpenLink) {
  const db = createScopedClient(link.companyId);
  const [statement, seller] = await Promise.all([getStatement(db, link.subject.id), getSeller(db, link.companyId)]);
  return statement && { statement, seller };
}
