import { invoiceHref } from "@/features/invoices/list-url";
import { sendReminder } from "@/features/money/remind";
import { REMIND_FROM, type RemindProblem } from "@/features/money/reminder";
import { languageOf } from "@/i18n/config";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { fromThisSite, goTo } from "@/server/same-site";
import { createScopedClient } from "@/server/tenant";

// "Open WhatsApp" on a reminder posts here from a new tab, as with an invoice: it is noted who reminded whom,
// the link starts to work, then the tab goes on to WhatsApp with the message.
export async function POST(request: Request, { params }: RouteContext<"/api/customers/[id]/remind">) {
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return goTo("/login");
  if (user.mustChangePassword) return goTo("/change-password");

  const { id } = await params;
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const invoiceId = field("invoiceId") || null;
  const from = REMIND_FROM.find((known) => known === field("from")) ?? "customer";
  const page =
    from === "money"
      ? `/money?remind=${encodeURIComponent(id)}`
      : from === "invoice" && invoiceId
        ? `${invoiceHref(encodeURIComponent(invoiceId))}?remind=${encodeURIComponent(id)}`
        : `/customers/${encodeURIComponent(id)}?remind=${encodeURIComponent(id)}`;
  const back = (problem: RemindProblem) => goTo(`${page}&remindProblem=${problem}`);
  if (!can(user.role, "payments.manage")) return back("noPermission");

  const result = await sendReminder(
    { user, db: createScopedClient(user.companyId) },
    {
      customerId: id,
      invoiceId,
      amount: field("amount"),
      language: languageOf(field("language")),
      message: field("message").replace(/\r\n?/g, "\n"),
    },
  );
  return "problem" in result ? back(result.problem) : goTo(result.whatsappUrl);
}
