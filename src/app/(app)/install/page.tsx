import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { QrCode } from "@/components/shared/qr-code";
import { InstallGuide } from "@/features/install/components/install-guide";
import { deviceOf } from "@/features/install/device";
import { appUrl } from "@/server/app-url";
import { getAppContext } from "@/server/auth/current-user";

/** For everybody who can log in: no role needs a permission for it. */
export default async function InstallPage() {
  await getAppContext();
  const t = await getTranslations("install");
  const address = appUrl();
  return (
    <>
      <PageHeader title={t("title")} description={t("text")} />
      <InstallGuide
        device={deviceOf((await headers()).get("user-agent") ?? "")}
        address={address}
        code={<QrCode text={address} label={t("codeLabel")} className="w-full rounded-lg ring-1 ring-foreground/10" />}
      />
    </>
  );
}
