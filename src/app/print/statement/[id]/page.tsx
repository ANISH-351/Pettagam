import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { getSeller } from "@/features/documents/seller";
import { StatementSheet } from "@/features/money/components/statement-sheet";
import { getStatement } from "@/features/money/statement";
import { languageToLocale } from "@/i18n/config";
import { readPrintJob } from "@/server/pdf/sign";
import { createScopedClient } from "@/server/tenant";

type Props = PageProps<"/print/statement/[id]">;

// Nothing is shown before the address is checked, so there is no instant static shell.
export const instant = false;

/** Everything here is read only for an address this server signed less than a minute ago. */
async function load({ params, searchParams }: Props) {
  await io(); // the clock is read for this request, never for a kept page
  const job = readPrintJob("statement", (await params).id, await searchParams);
  if (!job) return null;
  const db = createScopedClient(job.companyId);
  const [statement, seller, logo] = await Promise.all([
    getStatement(db, job.id),
    getSeller(db, job.companyId),
    db.companyLogo.findUnique({ where: { companyId: job.companyId } }),
  ]);
  return statement && { job, statement, seller, logo };
}

/** A PDF takes its title from the page. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  return { title: { absolute: found?.statement.customer.name ?? "" } };
}

export default async function PrintStatementPage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const { job, statement, seller, logo } = found;
  return (
    <StatementSheet
      statement={statement}
      seller={seller}
      locale={languageToLocale(job.language)}
      logo={logo && `data:${logo.mimeType};base64,${Buffer.from(logo.data).toString("base64")}`}
    />
  );
}
