import { getTranslations } from "next-intl/server";
import { getSeller } from "@/features/documents/seller";
import { currentVersion, getQuotation } from "@/features/quotations/queries";
import { languageOf } from "@/i18n/config";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { pdfFailed, pdfFileName, pdfResponse, quotationPdf } from "@/server/pdf/render";
import { createScopedClient } from "@/server/tenant";

// The PDF for staff: ?lang=EN|TA, and ?v=1 for an earlier version.
export async function GET(request: Request, { params }: RouteContext<"/api/quotes/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.mustChangePassword || !can(user.role, "quotations.view")) return new Response(null, { status: 403 });

  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const db = createScopedClient(user.companyId);
  const [quotation, seller] = await Promise.all([getQuotation(db, id), getSeller(db, user.companyId)]);
  if (!quotation) return new Response(null, { status: 404 });
  const wanted = query.get("v");
  const version = wanted
    ? quotation.versions.find((one) => String(one.revision) === wanted)
    : currentVersion(quotation);
  if (!version) return new Response(null, { status: 404 });

  try {
    const pdf = await quotationPdf(quotation, version, seller, languageOf(query.get("lang")));
    return pdfResponse(pdf, pdfFileName(quotation.number, version.revision), "inline");
  } catch (error) {
    const t = await getTranslations("publicPage");
    return pdfFailed(t("pdfFailed"), error);
  }
}
