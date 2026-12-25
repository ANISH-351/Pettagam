import { z } from "zod";
import { day, pastDayProblem } from "@/features/documents/schemas";
import type { PaymentMode } from "@/generated/prisma/enums";
import { D, type Dec } from "@/lib/money";
import { err, oneOf, optionalAmount, optionalText, requiredText } from "@/lib/validation";

export const REFERENCE_MAX = 60;
export const PAYMENT_NOTE_MAX = 500;

/** Cheques join in step 10, with depositing and bouncing (plans/07-orders.md, default 20). */
export const ADVANCE_MODES = ["CASH", "UPI", "BANK_TRANSFER"] as const satisfies readonly PaymentMode[];

export const ADVANCE_FIELDS = ["amount", "paymentDate", "mode", "reference", "note"] as const;

const money = {
  amount: optionalAmount.transform((value, ctx): Dec => {
    if (value && !value.isZero()) return value;
    ctx.addIssue({ code: "custom", message: err(value ? "moreThanZero" : "required") });
    return z.NEVER;
  }),
  paymentDate: day,
  mode: oneOf(ADVANCE_MODES),
  reference: optionalText(REFERENCE_MAX),
  note: optionalText(PAYMENT_NOTE_MAX),
};

const checkDay = (today: Date) => (value: { paymentDate: Date }, ctx: z.RefinementCtx) => {
  const message = pastDayProblem(value.paymentDate, today);
  if (message) ctx.addIssue({ code: "custom", path: ["paymentDate"], message });
};

export const advanceSchema = (today: Date) => z.object(money).superRefine(checkDay(today));

// ── A payment (plans/09-payments.md) ──

export const PAYMENT_FIELDS = [...ADVANCE_FIELDS, "tdsAmount", "discountAmount"] as const;

const deducted = optionalAmount.transform((value): Dec => value ?? new D(0));

/** `freeDiscount`: the owner. Everybody else says why a discount was given (Q3). */
export const paymentSchema = (today: Date, { freeDiscount }: { freeDiscount: boolean }) =>
  z
    .object({ ...money, tdsAmount: deducted, discountAmount: deducted })
    .superRefine(checkDay(today))
    .superRefine(({ discountAmount, note }, ctx) => {
      if (freeDiscount || discountAmount.isZero() || note) return;
      ctx.addIssue({ code: "custom", path: ["note"], message: err("discountNote") });
    });

/** What the form says each bill gets: [{ id, amount: "1500.00" }]. */
const billsSchema = z
  .array(z.object({ id: z.string().min(1).max(64), amount: z.string().regex(/^\d{1,12}(\.\d{1,2})?$/) }))
  .max(2000);

/** By bill; null when the form sent something else, or one bill twice. */
export function readBills(json: string): Map<string, Dec> | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const parsed = billsSchema.safeParse(raw);
  if (!parsed.success) return null;
  const bills = new Map(parsed.data.map(({ id, amount }) => [id, new D(amount)]));
  if (bills.size !== parsed.data.length) return null;
  return new Map([...bills].filter(([, amount]) => !amount.isZero()));
}

/** From this much on in cash, from one customer on one day or for one bill, the app warns (default 11). */
export const CASH_LIMIT = 200_000;
export const reachesCashLimit = (amount: Dec): boolean => amount.greaterThanOrEqualTo(CASH_LIMIT);

export const cancelReceiptSchema = z.object({ reason: requiredText(PAYMENT_NOTE_MAX) });
