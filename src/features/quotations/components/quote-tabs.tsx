import { getTranslations } from "next-intl/server";
import { LinkTabs } from "@/components/shared/link-tabs";
import type { Role } from "@/generated/prisma/enums";
import { can } from "@/lib/permissions";

/** "Quotes | Follow-ups" above the two lists on phones and tablets (PHASE1_PLAN §6); from 1024 px both are in the sidebar. */
export async function QuoteTabs({ role, active }: { role: Role; active: "quotes" | "followUps" }) {
  if (!can(role, "quotations.view") || !can(role, "followUps.view")) return null;
  const t = await getTranslations("nav");
  return (
    <div className="mb-4 lg:hidden">
      <LinkTabs
        label={t("quotesAndFollowUps")}
        tabs={[
          { key: "quotes", label: t("quotes"), href: "/quotes", active: active === "quotes" },
          { key: "followUps", label: t("followUps"), href: "/follow-ups", active: active === "followUps" },
        ]}
      />
    </div>
  );
}
