import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { History } from "@/features/activity/components/history";
import { CompanyForm } from "@/features/settings/components/company-form";
import { LogoForm } from "@/features/settings/components/logo-form";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function CompanySettingsPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "settings.manage")) return <NoAccess />;
  const t = await getTranslations();

  const company = await db.company.findUniqueOrThrow({
    where: { id: user.companyId },
    include: { logo: { select: { updatedAt: true } } },
  });

  return (
    <div className="grid gap-5">
      <PageHeader
        title={t("settings.company.title")}
        description={t("settings.company.description")}
        back={{ href: "/settings", label: t("settings.title") }}
        className="mb-0"
      />
      <LogoForm logoUrl={company.logo ? `/api/logo?v=${company.logo.updatedAt.getTime()}` : null} />
      <CompanyForm
        saved={{
          name: company.name,
          address: company.address ?? "",
          city: company.city ?? "",
          pincode: company.pincode ?? "",
          stateCode: company.stateCode,
          gstin: company.gstin ?? "",
          phone: company.phone ?? "",
          email: company.email ?? "",
        }}
      />
      <History entityType="company" entityId={company.id} title={t("settings.company.history")} />
    </div>
  );
}
