import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { BankForm } from "@/features/settings/components/bank-form";
import { UpiTest } from "@/features/settings/components/upi-test";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function BankSettingsPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "settings.manage")) return <NoAccess />;
  const t = await getTranslations("settings");
  const company = await db.company.findUniqueOrThrow({ where: { id: user.companyId } });

  return (
    <>
      <PageHeader
        title={t("bank.title")}
        description={t("bank.description")}
        back={{ href: "/settings", label: t("title") }}
      />
      <div className="grid grid-cols-1 gap-5">
        <BankForm
          saved={{
            bankName: company.bankName ?? "",
            bankAccountName: company.bankAccountName ?? "",
            bankAccountNumber: company.bankAccountNumber ?? "",
            bankIfsc: company.bankIfsc ?? "",
            bankBranch: company.bankBranch ?? "",
            upiId: company.upiId ?? "",
            upiPayeeName: company.upiPayeeName ?? "",
            upiLinks: company.upiLinks ? "on" : "",
          }}
        />
        {company.upiId && <UpiTest upiId={company.upiId} name={company.upiPayeeName ?? company.name} />}
      </div>
    </>
  );
}
