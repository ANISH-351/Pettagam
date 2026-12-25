import { sendQuotation, type SendProblem } from "@/features/quotations/send";
import { languageOf } from "@/i18n/config";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { fromThisSite, goTo } from "@/server/same-site";
import { createScopedClient } from "@/server/tenant";

// "Open WhatsApp" posts here from a new tab: the quotation is saved as sent, then the tab goes on to
// WhatsApp with the message. A plain form, because phones block a tab that opens only after waiting
// for a Server Action.
export async function POST(request: Request, { params }: RouteContext<"/api/quotes/[id]/send">) {
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return goTo("/login");
  if (user.mustChangePassword) return goTo("/change-password");

  const { id } = await params;
  const back = (problem: SendProblem) => goTo(`/quotes/${encodeURIComponent(id)}?send=1&problem=${problem}`);
  if (!can(user.role, "quotations.manage")) return back("noPermission");

  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const message = form.get("message");
  const result = await sendQuotation(
    { user, db: createScopedClient(user.companyId) },
    {
      id,
      revision: Number(form.get("revision")),
      language: languageOf(form.get("language")),
      redate: form.get("redate") === "1",
      message: typeof message === "string" ? message.replace(/\r\n?/g, "\n") : "",
    },
  );
  if ("problem" in result) return back(result.problem);
  return goTo(result.whatsappUrl ?? `/quotes/${encodeURIComponent(id)}`);
}
