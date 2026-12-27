import en from "../../messages/en.json";
import { stepMeta, STEP_ACTION, type Standing } from "../../src/features/cheques/history";
import { receiptLabel } from "../../src/features/payments/label";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, financialYear, toISODate, todayIST } from "../../src/lib/dates";
import { D, formatMoney, toDec, type Dec } from "../../src/lib/money";
import { formatDocNumber } from "../../src/lib/numbering";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_CHEQUES } from "./data/cheques";

// Puts data/cheques.ts into the database the way the app itself would have written it: the receipts, the bills
// they are on, each step with its history, and the follow-up of the one that bounced. Runs after the demo payments.

export async function createDemoCheques(db: RawPrismaClient, companyId: string): Promise<number> {
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId } });
  const today = todayIST();

  await db.$transaction(async (tx) => {
    for (const [index, demo] of DEMO_CHEQUES.entries()) {
      const pad = (count: number) => String(count).padStart(2, "0");
      const id = `demo-cheque-receipt-${pad(index + 1)}`;
      const customer = await tx.customer.findFirstOrThrow({ where: { companyId, name: demo.customer } });
      const bill = await tx.invoice.findFirstOrThrow({
        where: {
          id: typeof demo.bill === "number" ? `demo-invoice-${pad(demo.bill)}` : `demo-old-bill-${pad(Number(demo.bill.slice(4)))}`,
          companyId,
          customerId: customer.id,
          status: "ISSUED",
          balanceDue: { gt: 0 },
        },
      });
      const day = (daysAgo: number | undefined) => (daysAgo === undefined ? null : addDays(today, -daysAgo));
      const paymentDate = day(demo.daysAgo)!;
      const fy = financialYear(paymentDate);
      const row = { companyId, docType: "RECEIPT" as const, financialYear: fy };
      const counter = await tx.documentSequence.upsert({
        where: { companyId_docType_financialYear: row },
        create: { ...row, nextNumber: 2 },
        update: { nextNumber: { increment: 1 } },
      });
      const number = formatDocNumber(company.receiptPrefix, fy, counter.nextNumber - 1);
      const amount = demo.amount ? toDec(demo.amount) : toDec(bill.balanceDue);
      const share = D.min(amount, toDec(bill.balanceDue));
      const chequeDate = addDays(today, demo.datedIn);
      const createdAt = at(demo.daysAgo, 1 + index);

      const log: Omit<Prisma.ActivityLogCreateManyInput, "companyId">[] = [];
      const onReceipt = { userId: demo.by, entityType: "payment", entityId: id, entityLabel: receiptLabel(number, customer) };
      const onBill = (from: Dec, to: Dec, when: Date) =>
        log.push({
          userId: demo.by,
          entityType: "invoice",
          entityId: bill.id,
          entityLabel: `${bill.number} · ${customer.name}`,
          action: "update",
          changes: { receipt: [null, number], amountPaid: [from.toFixed(2), to.toFixed(2)] },
          createdAt: when,
        });
      const paid = toDec(bill.amountPaid);
      log.push({
        ...onReceipt,
        action: "create",
        changes: {
          amount: [null, amount.toFixed(2)],
          paymentDate: [null, toISODate(paymentDate)],
          mode: [null, "CHEQUE"],
          chequeNumber: [null, demo.number],
          bankName: [null, demo.bank],
          chequeDate: [null, toISODate(chequeDate)],
          ...(demo.note ? { notes: [null, demo.note] } : {}),
          [`bill:${bill.number}`]: [null, share.toFixed(2)],
        },
        createdAt,
      });
      onBill(paid, paid.plus(share), createdAt);

      // ── Its way ──
      let now: Standing = { status: "RECEIVED", depositedOn: null, clearedOn: null, bouncedOn: null, bounceReason: null };
      const step = (after: Partial<Standing>, when: Date, meta: Parameters<typeof stepMeta>[0] = {}) => {
        const before = now;
        now = { ...now, ...after };
        const changes: Record<string, (string | null)[]> = { cheque: [before.status, now.status] };
        for (const field of ["depositedOn", "clearedOn", "bouncedOn"] as const) {
          if (after[field]) changes[field] = [null, toISODate(after[field])];
        }
        if (after.bounceReason) changes.bounceReason = [null, after.bounceReason];
        log.push({ ...onReceipt, action: STEP_ACTION, changes, meta: stepMeta({ before, ...meta }), createdAt: when });
      };
      if (demo.depositedDaysAgo !== undefined) {
        step({ status: "DEPOSITED", depositedOn: day(demo.depositedDaysAgo) }, at(demo.depositedDaysAgo, 6 + (index % 2)));
      }
      if (demo.clearedDaysAgo !== undefined) {
        step({ status: "CLEARED", clearedOn: day(demo.clearedDaysAgo) }, at(demo.clearedDaysAgo, 2));
      }
      if (demo.bounced) {
        // The bank said so yesterday; it was marked today, so the follow-up is for today.
        const when = at(0);
        const followUp = await tx.followUp.create({
          data: {
            id: `demo-cheque-follow-up-${pad(index + 1)}`,
            companyId,
            customerId: customer.id,
            invoiceId: bill.id,
            note: en.cheques.followUpNote.replace("{number}", demo.number).replace("{amount}", formatMoney(amount)),
            dueDate: today,
            isAuto: true,
            assignedToId: demo.by,
            createdById: demo.by,
            createdAt: when,
          },
        });
        onBill(paid.plus(share), paid, when);
        log.push({
          userId: demo.by,
          entityType: "followUp",
          entityId: followUp.id,
          entityLabel: customer.name,
          action: "create",
          changes: { note: [null, followUp.note] },
          createdAt: when,
        });
        step({ status: "BOUNCED", bouncedOn: day(demo.bounced.daysAgo), bounceReason: demo.bounced.reason }, when, {
          bills: [{ id: bill.id, amount: share.toFixed(2) }],
          followUp: followUp.id,
        });
      }

      await tx.payment.create({
        data: {
          id,
          companyId,
          number,
          customerId: customer.id,
          paymentDate,
          clearedOn: now.clearedOn,
          mode: "CHEQUE",
          amount: amount.toFixed(2),
          unallocated: demo.bounced ? "0.00" : amount.minus(share).toFixed(2),
          status: now.status === "CLEARED" ? "CLEARED" : now.status === "BOUNCED" ? "BOUNCED" : "PENDING",
          note: demo.note ?? null,
          createdById: demo.by,
          createdAt,
          cheque: {
            create: {
              companyId,
              customerId: customer.id,
              chequeNumber: demo.number,
              bankName: demo.bank,
              chequeDate,
              amount: amount.toFixed(2),
              ...now,
              createdAt,
            },
          },
        },
      });
      if (!demo.bounced) {
        await tx.paymentAllocation.create({ data: { companyId, paymentId: id, invoiceId: bill.id, amount: share.toFixed(2), createdAt } });
        await tx.invoice.update({
          where: { id: bill.id },
          data: { amountPaid: paid.plus(share).toFixed(2), balanceDue: toDec(bill.balanceDue).minus(share).toFixed(2) },
        });
      }
      await tx.activityLog.createMany({ data: log.map((entry) => ({ companyId, ...entry })) });
    }
  });
  return DEMO_CHEQUES.length;
}
