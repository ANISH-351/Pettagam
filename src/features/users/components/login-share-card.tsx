"use client";

import { useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { cn } from "@/lib/utils";
import type { LoginShare } from "../actions";

/** The login details, shown once, with WhatsApp and Copy to send them to the person. */
export function LoginShareCard({
  share,
  title,
  className,
  children,
}: {
  share: LoginShare;
  title: string;
  className?: string;
  /** Extra buttons under the card. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("users");
  const tc = useTranslations("common");

  return (
    <section
      className={cn("grid gap-4 rounded-xl bg-card p-4 ring-1 ring-emerald-600/30 sm:p-5", className)}
      aria-live="polite"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <dl className="grid gap-3 rounded-lg bg-muted/60 p-4 text-sm">
        <div className="grid gap-0.5">
          <dt className="text-muted-foreground">{t("loginUrl")}</dt>
          <dd className="font-medium break-all">{share.url}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-muted-foreground">{t("loginWith")}</dt>
          <dd className="font-medium tabular-nums">{share.login}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-muted-foreground">{t("tempPassword")}</dt>
          <dd className="font-mono text-xl font-semibold tracking-wider">{share.password}</dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">{t("shareHint")}</p>
      <div className="flex flex-wrap gap-2">
        <WhatsAppButton phone={share.whatsappTo} text={share.shareText} label={tc("shareOnWhatsApp")} />
        <CopyButton text={share.shareText} label={tc("copy")} copiedLabel={tc("copied")} />
        {children}
      </div>
    </section>
  );
}
