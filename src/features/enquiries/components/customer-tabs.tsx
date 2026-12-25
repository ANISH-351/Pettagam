import { getTranslations } from "next-intl/server";
import { LinkTabs } from "@/components/shared/link-tabs";
import type { Role } from "@/generated/prisma/enums";
import { can } from "@/lib/permissions";

/**
 * "Customers | Enquiries" above the two lists on phones and tablets (PHASE1_PLAN §6): Enquiries has
 * no place of its own in the bottom bar. From 1024 px both are in the sidebar.
 */
export async function CustomerTabs({ role, active }: { role: Role; active: "customers" | "enquiries" }) {
  if (!can(role, "enquiries.manage") || !can(role, "customers.view")) return null;
  const t = await getTranslations("nav");
  return (
    <div className="mb-4 lg:hidden">
      <LinkTabs
        label={t("customersAndEnquiries")}
        tabs={[
          { key: "customers", label: t("customers"), href: "/customers", active: active === "customers" },
          { key: "enquiries", label: t("enquiries"), href: "/enquiries", active: active === "enquiries" },
        ]}
      />
    </div>
  );
}
