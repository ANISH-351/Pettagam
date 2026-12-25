import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { PrintLayout } from "@/features/documents/components/print-layout";
import { quotationDocument } from "@/features/documents/document";
import { getSeller } from "@/features/documents/seller";
import { getQuotation } from "@/features/quotations/queries";
import { languageToLocale } from "@/i18n/config";
import { readPrintJob } from "@/server/pdf/sign";
import { createScopedClient } from "@/server/tenant";

type Props = PageProps<"/print/quotation/[id]">;

// Nothing is shown before the address is checked, so there is no instant static shell.
export const instant = false;

/** Everything here is read only for an address this server signed less than a minute ago. */
async function load({ params, searchParams }: Props) {
  await io(); // the clock is read for this request, never for a kept page
  const job = readPrintJob("quotation", (await params).id, await searchParams);
  if (!job) return null;
  const db = createScopedClient(job.companyId);
  const [quotation, seller, logo] = await Promise.all([
    getQuotation(db, job.id),
    getSeller(db, job.companyId),
    db.companyLogo.findUnique({ where: { companyId: job.companyId } }),
  ]);
  const version = quotation?.versions.find((one) => one.revision === job.part);
  return quotation && version ? { job, quotation, version, seller, logo } : null;
}

/** A PDF takes its title from the page. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  return { title: { absolute: found?.quotation.number ?? "" } };
}

export default async function PrintQuotationPage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { job, quotation, version, seller, logo } = found;
  return (
    <PrintLayout
      doc={quotationDocument(quotation.number, version, quotation.customer, seller)}
      locale={languageToLocale(job.language)}
      logo={logo && `data:${logo.mimeType};base64,${Buffer.from(logo.data).toString("base64")}`}
    />
  );
}
