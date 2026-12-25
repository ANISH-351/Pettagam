import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { DocumentsForm } from "@/features/settings/components/documents-form";
import { financialYear, financialYearLabel, todayIST } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";
import { nextNumbers } from "@/server/numbering";

export default async function DocumentSettingsPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "settings.manage")) return <NoAccess />;
  const t = await getTranslations("settings");

  const fy = financialYear(todayIST());
  const [company, next] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: user.companyId } }),
    nextNumbers(db, fy),
  ]);

  return (
    <>
      <PageHeader
        title={t("documents.title")}
        description={t("documents.description")}
        back={{ href: "/settings", label: t("title") }}
      />
      <DocumentsForm
        fy={fy}
        fyLabel={financialYearLabel(fy)}
        saved={{
          quotationPrefix: company.quotationPrefix,
          orderPrefix: company.orderPrefix,
          invoicePrefix: company.invoicePrefix,
          receiptPrefix: company.receiptPrefix,
          nextNumber_QUOTATION: String(next.QUOTATION),
          nextNumber_ORDER: String(next.ORDER),
          nextNumber_INVOICE: String(next.INVOICE),
          nextNumber_RECEIPT: String(next.RECEIPT),
          defaultCreditDays: String(company.defaultCreditDays),
          quoteValidityDays: String(company.quoteValidityDays),
          followUpDays: company.followUpDays,
          docLanguage: company.docLanguage,
          roundOffTotals: company.roundOffTotals ? "on" : "",
          quotationTerms: company.quotationTerms ?? "",
          invoiceTerms: company.invoiceTerms ?? "",
        }}
      />
    </>
  );
}
