import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { docCompany } from "@/features/documents/queries";
import { MessageForm } from "@/features/messages/components/message-form";
import { messageTexts } from "@/features/messages/queries";
import { addDays, financialYear, formatDate, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatDocNumber } from "@/lib/numbering";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";
import { publicUrl } from "@/server/public-links";

export default async function MessageSettingsPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "settings.manage")) return <NoAccess />;
  const t = await getTranslations("settings");
  const today = todayIST();
  const [quotation, invoice, reminder, company, { quotationPrefix }] = await Promise.all([
    messageTexts(db, "QUOTATION_SEND"),
    messageTexts(db, "INVOICE_SEND"),
    messageTexts(db, "PAYMENT_REMINDER"),
    docCompany(db, user.companyId),
    db.company.findUniqueOrThrow({ where: { id: user.companyId }, select: { quotationPrefix: true } }),
  ]);
  const sample = {
    customer_name: t("messages.sampleName"),
    amount: formatMoney("142144"),
    link: publicUrl("…"),
    company_name: user.companyName,
  };

  return (
    <>
      <PageHeader
        title={t("messages.title")}
        description={t("messages.description")}
        back={{ href: "/settings", label: t("title") }}
      />
      <div className="grid grid-cols-1 gap-8">
        <MessageForm
          messageKey="QUOTATION_SEND"
          texts={quotation}
          sample={{
            ...sample,
            number: formatDocNumber(quotationPrefix, financialYear(today), 1),
            valid_until: formatDate(addDays(today, company.quoteValidityDays)),
          }}
        />
        <MessageForm
          messageKey="INVOICE_SEND"
          texts={invoice}
          sample={{
            ...sample,
            number: formatDocNumber(company.invoicePrefix, financialYear(today), 1),
            balance: formatMoney("71072"),
            due_date: formatDate(addDays(today, company.defaultCreditDays)),
          }}
        />
        <MessageForm
          messageKey="PAYMENT_REMINDER"
          texts={reminder}
          sample={{
            ...sample,
            bills: formatDocNumber(company.invoicePrefix, financialYear(today), 1),
            due_date: formatDate(addDays(today, -5)),
            upi_link: `${sample.link}#pay`,
          }}
        />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">{t("messages.later")}</p>
    </>
  );
}
