import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Language } from "@/generated/prisma/enums";
import type { Seller } from "@/features/documents/document";
import type { InvoiceDetail } from "@/features/invoices/queries";
import type { Statement } from "@/features/money/statement";
import type { QuoteDetail, QuoteVersion } from "@/features/quotations/queries";
import { formatDate } from "@/lib/dates";
import { printPdf } from "./browser";
import { printPath, type PrintJob } from "./sign";

// PDFs are kept in storage/pdf/ (git-ignored) and made again only when something on them changed.
// Deleting that folder does no harm.

const FOLDER = path.join(process.cwd(), "storage", "pdf");

/** Raise this when the look of the PDF changes, so the kept ones are made again. */
const LAYOUT = 2;

const running = new Map<string, Promise<Buffer>>();

/** "QT-2627-0001.pdf", and "QT-2627-0001-v2.pdf" for a later version. */
export function pdfFileName(number: string, revision = 1): string {
  return `${number}${revision > 1 ? `-v${revision}` : ""}.pdf`.replace(/[^\w.-]/g, "-");
}

export async function quotationPdf(
  quotation: QuoteDetail,
  version: QuoteVersion,
  seller: Seller,
  language: Language,
): Promise<Buffer> {
  const state = [
    LAYOUT,
    version.id,
    // A sent version never changes; a draft does, and with it the quotation.
    version.sentAt?.getTime() ?? quotation.updatedAt.getTime(),
    quotation.customer.updatedAt.getTime(),
    seller.updatedAt.getTime(),
    seller.logo?.updatedAt.getTime() ?? 0,
  ].join(":");
  const job: PrintJob = { kind: "quotation", id: quotation.id, companyId: seller.id, part: version.revision, language };
  return keptPdf(job, state, quotation.number, true);
}

/**
 * The PDF of an invoice the buyer has. Everything on it is fixed since then, except "Cancelled" and the
 * logo. `copies` is 1, or one for each who needs it.
 */
export async function invoicePdf(invoice: InvoiceDetail, seller: Seller, language: Language, copies: number): Promise<Buffer> {
  const state = [
    LAYOUT,
    invoice.givenAt?.getTime(),
    invoice.status,
    seller.logo?.updatedAt.getTime() ?? 0,
    // Cancelled before the buyer had it: our own details aren't kept on it.
    invoice.seller ? 0 : seller.updatedAt.getTime(),
  ].join(":");
  return keptPdf({ kind: "invoice", id: invoice.id, companyId: seller.id, part: copies, language }, state, invoice.number, copies === 1);
}

/** All open bills of a customer, as they are today. */
export async function statementPdf(statement: Statement, seller: Seller, language: Language): Promise<Buffer> {
  const { customer, today, bills, lastPayment } = statement;
  const state = JSON.stringify([
    LAYOUT,
    today,
    customer,
    bills.map(({ id, number, invoiceDate, dueDate, balanceDue }) => [id, number, invoiceDate, dueDate, balanceDue.toFixed(2)]),
    lastPayment && [lastPayment.date, lastPayment.amount.toFixed(2)],
    seller.updatedAt,
    seller.logo?.updatedAt,
  ]);
  const job: PrintJob = { kind: "statement", id: customer.id, companyId: seller.id, part: 1, language };
  return keptPdf(job, state, customer.name, true);
}

/** "Open-bills-25-12-2026.pdf": the customer's name stays out of it, file names go through many hands. */
export const statementFileName = ({ today }: Pick<Statement, "today">): string => pdfFileName(`Open-bills-${formatDate(today)}`);

/** The kept file when `state` is still the same, or a new one. */
async function keptPdf(print: PrintJob, state: string, number: string, numbered: boolean): Promise<Buffer> {
  const slot = `${print.id}-v${print.part}-${print.language}-`;
  const name = `${slot}${createHash("sha256").update(state).digest("hex").slice(0, 16)}.pdf`;
  const folder = path.join(FOLDER, print.companyId);
  const file = path.join(folder, name);

  const kept = await readFile(file).catch(() => null);
  if (kept) return kept;
  const already = running.get(file);
  if (already) return already;

  const job = (async () => {
    const pdf = Buffer.from(await printPdf(printPath(print), number, { numbered }));
    await keep(folder, slot, file, pdf).catch((error) => console.error("The PDF could not be kept:", error));
    return pdf;
  })().finally(() => running.delete(file));
  running.set(file, job);
  return job;
}

async function keep(folder: string, slot: string, file: string, pdf: Buffer) {
  await mkdir(folder, { recursive: true });
  const older = (await readdir(folder)).filter((name) => name.startsWith(slot));
  const unfinished = `${file}.${randomUUID()}.tmp`; // nobody ever reads half a file
  await writeFile(unfinished, pdf);
  await rename(unfinished, file);
  await Promise.all(older.map((name) => rm(path.join(folder, name), { force: true })));
}

export function pdfResponse(pdf: Buffer, fileName: string, show: "inline" | "attachment"): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${show}; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}

/** When Chrome is missing or didn't answer. */
export function pdfFailed(text: string, error: unknown): Response {
  console.error("The PDF could not be made:", error);
  return new Response(text, { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
}
