import { getTranslations } from "next-intl/server";
import { publicDocument } from "@/features/public-page/load";
import { languageToLocale } from "@/i18n/config";
import { invoicePdf, pdfFailed, pdfFileName, pdfResponse, quotationPdf, statementFileName, statementPdf } from "@/server/pdf/render";
import { goTo } from "@/server/same-site";

/** The PDF for the buyer: the same document and language as the page of this link. */
export async function GET(_request: Request, { params }: RouteContext<"/p/[token]/pdf">) {
  const { token } = await params;
  const found = await publicDocument(token);
  // Back to the page, which says in both languages that the link doesn't work.
  if (!found) return goTo(`/p/${encodeURIComponent(token)}`);
  const { link, seller } = found;
  try {
    if (found.kind === "invoice") {
      const pdf = await invoicePdf(found.invoice, seller, link.language, 1);
      return pdfResponse(pdf, pdfFileName(found.invoice.number), "attachment");
    }
    if (found.kind === "statement") {
      return pdfResponse(await statementPdf(found.statement, seller, link.language), statementFileName(found.statement), "attachment");
    }
    const { quotation, version } = found;
    const pdf = await quotationPdf(quotation, version, seller, link.language);
    return pdfResponse(pdf, pdfFileName(quotation.number, version.revision), "attachment");
  } catch (error) {
    const t = await getTranslations({ locale: languageToLocale(link.language), namespace: "publicPage" });
    return pdfFailed(t("pdfFailed"), error);
  }
}
