import { sendInvoice, type SendProblem } from "@/features/invoices/send";
import { languageOf } from "@/i18n/config";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { fromThisSite, goTo } from "@/server/same-site";
import { createScopedClient } from "@/server/tenant";

// "Open WhatsApp" posts here from a new tab: the buyer gets the invoice now, then the tab goes on to
// WhatsApp with the message. A plain form, because phones block a tab that opens only after waiting
// for a Server Action.
export async function POST(request: Request, { params }: RouteContext<"/api/invoices/[id]/send">) {
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return goTo("/login");
  if (user.mustChangePassword) return goTo("/change-password");

  const { id } = await params;
  const back = (problem: SendProblem) => goTo(`/invoices/${encodeURIComponent(id)}?send=1&problem=${problem}`);
  if (!can(user.role, "invoices.manage")) return back("noPermission");

  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const message = form.get("message");
  const result = await sendInvoice(
    { user, db: createScopedClient(user.companyId) },
    {
      id,
      stamp: String(form.get("stamp")),
      language: languageOf(form.get("language")),
      message: typeof message === "string" ? message.replace(/\r\n?/g, "\n") : "",
    },
  );
  return "problem" in result ? back(result.problem) : goTo(result.whatsappUrl);
}
