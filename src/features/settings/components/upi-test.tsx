import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FormSection } from "@/components/shared/form-field";
import { QrCode } from "@/components/shared/qr-code";
import { buttonVariants } from "@/components/ui/button";
import { upiAddress } from "@/lib/upi";

/**
 * The saved UPI ID as a buyer meets it: the QR code, and a link that opens a UPI app with one rupee. With it the
 * owner finds out whether their UPI ID accepts payment links (plans/09-payments.md, Q1).
 */
export async function UpiTest({ upiId, name }: { upiId: string; name: string }) {
  const t = await getTranslations("settings.bank");
  const address = upiAddress({ upiId, name, amount: 1, note: "Test" });
  return (
    <FormSection title={t("testSection")} description={t("testText")}>
      <div className="flex flex-wrap items-start gap-5">
        <QrCode text={address} label={t("testQr")} className="w-40 rounded-lg ring-1 ring-foreground/10" />
        <div className="grid min-w-0 flex-1 basis-56 justify-items-start gap-2">
          <p className="font-medium wrap-anywhere">{upiId}</p>
          <p className="text-sm text-muted-foreground">{t("testHow")}</p>
          <a href={address} className={buttonVariants({ variant: "outline" })}>
            <ExternalLink aria-hidden />
            {t("testLink")}
          </a>
        </div>
      </div>
    </FormSection>
  );
}
