import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { parseISODate, toISODate } from "@/lib/dates";

// What the history of a receipt keeps about its cheque, besides what people read there: enough to take a step
// back, and to put a cheque that is deposited again on the bills it had (plans/10-cheques.md, Q1 and default 10).

export const STEP_ACTION = "cheque";
export const BACK_ACTION = "cheque_back";

type Dates = { depositedOn: Date | null; clearedOn: Date | null; bouncedOn: Date | null };
export type Standing = Dates & { status: "RECEIVED" | "DEPOSITED" | "CLEARED" | "BOUNCED"; bounceReason: string | null };
export type Bill = { id: string; amount: string };

const date = z
  .string()
  .nullable()
  .transform((text) => (text ? parseISODate(text) : null));
const metaSchema = z.object({
  /** The cheque before this step. */
  before: z
    .object({
      status: z.enum(["RECEIVED", "DEPOSITED", "CLEARED", "BOUNCED"]),
      depositedOn: date,
      clearedOn: date,
      bouncedOn: date,
      bounceReason: z.string().nullable(),
    })
    .optional(),
  /** The bills it was on when it bounced. */
  bills: z.array(z.object({ id: z.string(), amount: z.string() })).optional(),
  /** The follow-up this step planned, or closed. */
  followUp: z.string().optional(),
});
type Meta = z.output<typeof metaSchema>;

const iso = (day: Date | null) => day && toISODate(day);

export function stepMeta({ before, bills, followUp }: { before?: Standing; bills?: Bill[]; followUp?: string }): Prisma.InputJsonObject {
  return {
    ...(before
      ? {
          before: {
            status: before.status,
            depositedOn: iso(before.depositedOn),
            clearedOn: iso(before.clearedOn),
            bouncedOn: iso(before.bouncedOn),
            bounceReason: before.bounceReason,
          },
        }
      : {}),
    ...(bills ? { bills } : {}),
    ...(followUp ? { followUp } : {}),
  };
}

export type ChequePast = {
  /** The last step that wasn't taken back: what there was before it, and its follow-up. */
  last: { before: Standing; followUp: string | null } | null;
  /** The bills the cheque was on when it stopped counting the last time. */
  bills: Bill[];
};

/** Reads the entries of one cheque, the oldest first. */
export function readPast(entries: readonly { action: string; meta: unknown }[]): ChequePast {
  const steps: Meta[] = [];
  let bills: Bill[] = [];
  for (const { action, meta } of entries) {
    const parsed = metaSchema.safeParse(meta ?? {});
    const read: Meta = parsed.success ? parsed.data : {};
    if (read.bills) bills = read.bills;
    if (action === STEP_ACTION) steps.push(read);
    else if (action === BACK_ACTION) steps.pop();
  }
  const last = steps.at(-1);
  return { last: last?.before ? { before: last.before, followUp: last.followUp ?? null } : null, bills };
}
