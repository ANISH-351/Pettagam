import { sendSummary } from "@/features/dashboard/send";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { fromThisSite, goTo } from "@/server/same-site";
import { createScopedClient } from "@/server/tenant";

// "Send to my WhatsApp" posts here from a new tab, as with an invoice: it is noted who sent the summary, then the
// tab goes on to WhatsApp with the text. It is written here, so the browser can't send other numbers.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return goTo("/login");
  if (user.mustChangePassword) return goTo("/change-password");
  if (!can(user.role, "summary.view")) return goTo("/summary"); // says "no access"

  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const whatsappUrl = await sendSummary(
    { user, db: createScopedClient(user.companyId) },
    { day: String(form.get("day") ?? ""), own: form.get("to") !== "other" },
  );
  return goTo(whatsappUrl ?? "/summary");
}
