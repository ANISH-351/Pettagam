import "server-only";
import type { PaymentMode } from "@/generated/prisma/enums";
import { D, toDec, type Dec } from "@/lib/money";
import type { ScopedTx } from "@/server/tenant";
import { reachesCashLimit } from "./schemas";

// What the app asks about before a payment is saved. None of it blocks: the person can save all the same
// (plans/09-payments.md, defaults 7 and 11; plans/10-cheques.md, default 5).

export type Doubt =
  | { kind: "sameAmount" | "sameReference" | "sameCheque"; number: string; name: string; amount: Dec; date: Date }
  | { kind: "cashDay" | "cashBill"; amount: Dec; bill?: string };

/** What the form sends back once the person has seen it. Something new since then is asked again. */
export const doubtKey = (doubt: Doubt): string => `${doubt.kind}:${"number" in doubt ? doubt.number : (doubt.bill ?? "")}`;

const VALID = { status: { notIn: ["CANCELLED", "BOUNCED"] as ("CANCELLED" | "BOUNCED")[] } };

export async function doubtsAbout(
  tx: ScopedTx,
  payment: {
    customerId: string;
    amount: Dec;
    paymentDate: Date;
    mode: PaymentMode;
    reference: string | null;
    cheque: { chequeNumber: string; bankName: string } | null;
  },
  shares: ReadonlyMap<string, Dec>,
): Promise<Doubt[]> {
  const { customerId, amount, paymentDate, mode, reference, cheque } = payment;
  const select = { number: true, amount: true, paymentDate: true, customer: { select: { name: true } } };
  const [byCheque, byAmount, byReference] = await Promise.all([
    // Also a bounced one: that is deposited again, not recorded again.
    cheque
      ? tx.payment.findFirst({
          where: { status: { not: "CANCELLED" }, customerId, cheque: { chequeNumber: cheque.chequeNumber, bankName: cheque.bankName } },
          select,
          orderBy: { createdAt: "desc" },
        })
      : null,
    // Several cheques of the same amount on one day, one for each month, are what they look like.
    tx.payment.findFirst({
      where: { ...VALID, customerId, amount: amount.toFixed(2), paymentDate, ...(cheque ? { mode: { not: "CHEQUE" } } : {}) },
      select,
      orderBy: { createdAt: "desc" },
    }),
    reference ? tx.payment.findFirst({ where: { ...VALID, reference }, select, orderBy: { createdAt: "desc" } }) : null,
  ]);
  const named = (kind: "sameAmount" | "sameReference" | "sameCheque", found: NonNullable<typeof byAmount>): Doubt => ({
    kind,
    number: found.number,
    name: found.customer.name,
    amount: toDec(found.amount),
    date: found.paymentDate,
  });
  const doubts: Doubt[] = [];
  if (byCheque) doubts.push(named("sameCheque", byCheque));
  if (byReference) doubts.push(named("sameReference", byReference));
  if (byAmount && byAmount.number !== byReference?.number) doubts.push(named("sameAmount", byAmount));
  if (mode === "CASH") {
    const large = await largeCash(tx, { customerId, amount, paymentDate }, shares);
    if (large) doubts.push(large);
  }
  return doubts;
}

/** Cash from one customer on one day, or for one bill, from ₹2,00,000 on. */
async function largeCash(
  tx: ScopedTx,
  { customerId, amount, paymentDate }: { customerId: string; amount: Dec; paymentDate: Date },
  shares: ReadonlyMap<string, Dec>,
): Promise<Doubt | null> {
  const cash = { ...VALID, mode: "CASH" as const };
  const day = await tx.payment.aggregate({ where: { ...cash, customerId, paymentDate }, _sum: { amount: true } });
  const onDay = amount.plus(toDec(day._sum.amount));
  if (reachesCashLimit(onDay)) return { kind: "cashDay", amount: onDay };

  const before = await tx.paymentAllocation.findMany({
    where: { invoiceId: { in: [...shares.keys()] }, payment: cash },
    select: { invoiceId: true, amount: true, invoice: { select: { number: true } } },
  });
  for (const [invoiceId, share] of shares) {
    const earlier = before.filter((one) => one.invoiceId === invoiceId);
    const onBill = earlier.reduce((total, one) => total.plus(toDec(one.amount)), D.min(share, amount));
    if (earlier.length > 0 && reachesCashLimit(onBill)) return { kind: "cashBill", amount: onBill, bill: earlier[0].invoice.number };
  }
  return null;
}
