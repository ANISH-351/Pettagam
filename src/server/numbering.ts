import "server-only";
import type { DocType } from "@/generated/prisma/enums";
import { financialYear } from "@/lib/dates";
import { formatDocNumber, parseDocNumber } from "@/lib/numbering";
import type { ScopedDb } from "./tenant";

// Number counters live in DocumentSequence: one row per company, document type and financial year.
// A missing row means "start at 1".

export const DOC_TYPES: DocType[] = ["QUOTATION", "ORDER", "INVOICE", "RECEIPT"];

export type Prefixes = Record<DocType, string>;

export function prefixesOf(company: {
  quotationPrefix: string;
  orderPrefix: string;
  invoicePrefix: string;
  receiptPrefix: string;
}): Prefixes {
  return {
    QUOTATION: company.quotationPrefix,
    ORDER: company.orderPrefix,
    INVOICE: company.invoicePrefix,
    RECEIPT: company.receiptPrefix,
  };
}

/** The next number of each document type in a financial year. */
export async function nextNumbers(
  db: Pick<ScopedDb, "documentSequence">,
  fy: string,
): Promise<Record<DocType, number>> {
  const rows = await db.documentSequence.findMany({ where: { financialYear: fy } });
  const result = { QUOTATION: 1, ORDER: 1, INVOICE: 1, RECEIPT: 1 } as Record<DocType, number>;
  for (const row of rows) result[row.docType] = row.nextNumber;
  return result;
}

/**
 * The highest number already used for a document type with this prefix in this financial year
 * (0 if none). The owner may not set the next number at or below it, or two documents would clash.
 */
export async function highestUsedNumber(
  db: Pick<ScopedDb, "quotation" | "order" | "invoice" | "payment">,
  docType: DocType,
  prefix: string,
  fy: string,
): Promise<number> {
  const startsWith = `${prefix}-${fy}-`;
  const where = { number: { startsWith } };
  const select = { number: true } as const;
  let numbers: { number: string }[];
  switch (docType) {
    case "QUOTATION":
      numbers = await db.quotation.findMany({ where, select });
      break;
    case "ORDER":
      numbers = await db.order.findMany({ where, select });
      break;
    case "INVOICE":
      numbers = await db.invoice.findMany({ where: { ...where, kind: "TAX_INVOICE" }, select });
      break;
    case "RECEIPT":
      numbers = await db.payment.findMany({ where, select });
      break;
  }
  return numbers.reduce((max, row) => Math.max(max, parseDocNumber(row.number)?.n ?? 0), 0);
}

type SequenceTx = Pick<ScopedDb, "documentSequence">;

/**
 * Takes the next number for a new document. Call it inside the transaction that creates the
 * document: the row stays locked until that transaction ends, so two people saving at the same
 * moment can never get the same number.
 */
export async function takeNextNumber(
  tx: SequenceTx,
  companyId: string,
  docType: DocType,
  prefix: string,
  documentDate: Date,
): Promise<string> {
  const fy = financialYear(documentDate);
  await tx.documentSequence.createMany({
    data: [{ companyId, docType, financialYear: fy, nextNumber: 1 }],
    skipDuplicates: true,
  });
  const row = await tx.documentSequence.update({
    where: { companyId_docType_financialYear: { companyId, docType, financialYear: fy } },
    data: { nextNumber: { increment: 1 } },
  });
  return formatDocNumber(prefix, fy, row.nextNumber - 1);
}
