import { getTranslations } from "next-intl/server";
import { getSeller } from "@/features/documents/seller";
import { copiesFor } from "@/features/invoices/document";
import { giveInvoice } from "@/features/invoices/give";
import { getInvoice } from "@/features/invoices/queries";
import type { SendProblem } from "@/features/invoices/send";
import { languageOf } from "@/i18n/config";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { invoicePdf, pdfFailed, pdfFileName, pdfResponse } from "@/server/pdf/render";
import { fromThisSite, goTo } from "@/server/same-site";
import { createScopedClient } from "@/server/tenant";

// "Print" and "PDF" post here from a new tab: from now on the buyer has the invoice, so it can't be
// changed any more. Then the tab goes on to the PDF itself.
export async function POST(request: Request, { params }: RouteContext<"/api/invoices/[id]/pdf">) {
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return goTo("/login");
  if (user.mustChangePassword) return goTo("/change-password");

  const { id } = await params;
  const page = `/invoices/${encodeURIComponent(id)}`;
  const back = (problem: SendProblem) => goTo(`${page}?send=print&problem=${problem}`);
  if (!can(user.role, "invoices.manage")) return back("noPermission");

  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const db = createScopedClient(user.companyId);
  const [invoice, seller] = await Promise.all([getInvoice(db, id), getSeller(db, user.companyId)]);
  if (invoice?.kind !== "TAX_INVOICE") return back("notFound");
  const all = form.get("copies") === "all";
  // A cancelled one can still be printed, with "Cancelled" across it.
  if (invoice.status === "ISSUED" && !invoice.givenAt) {
    const given = await db.$transaction((tx) =>
      giveInvoice(tx, { user, db }, invoice, seller, String(form.get("stamp")), all ? "print" : "pdf"),
    );
    if (!given) return back("changedMeanwhile");
  }
  return goTo(`/api${page}/pdf?lang=${languageOf(form.get("language"))}${all ? "&copies=all" : ""}`);
}

/** The PDF itself, only of an invoice the buyer has (or that is cancelled): it never changes again. */
export async function GET(request: Request, { params }: RouteContext<"/api/invoices/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.mustChangePassword || !can(user.role, "invoices.view")) return new Response(null, { status: 403 });

  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const db = createScopedClient(user.companyId);
  const [invoice, seller] = await Promise.all([getInvoice(db, id), getSeller(db, user.companyId)]);
  if (invoice?.kind !== "TAX_INVOICE") return new Response(null, { status: 404 });
  if (invoice.status === "ISSUED" && !invoice.givenAt) return goTo(`/invoices/${encodeURIComponent(id)}?send=print`);

  const copies = query.get("copies") === "all" ? copiesFor(invoice.items, true).length : 1;
  try {
    const pdf = await invoicePdf(invoice, seller, languageOf(query.get("lang")), copies);
    return pdfResponse(pdf, pdfFileName(invoice.number), "inline");
  } catch (error) {
    const t = await getTranslations("publicPage");
    return pdfFailed(t("pdfFailed"), error);
  }
}
