import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/shared/copy-button";
import { buttonVariants } from "@/components/ui/button";
import type { Language } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";
import { formatDay } from "@/lib/dates";
import type { DocumentLinks } from "@/server/public-links";
import { LinkOffButton } from "./send-parts";

/** The buyer's link of a document: copy it, see it, how often it was opened, switch it off. Beside it the PDFs. */
export async function ShareSection({
  title,
  links,
  language,
  canManage,
  sent,
  switchOff,
  children,
}: {
  title: string;
  links: DocumentLinks;
  /** Its own language; that link is shown first. */
  language: Language;
  canManage: boolean;
  /** It was sent once, so a missing link was switched off. */
  sent: boolean;
  switchOff: () => Promise<FormState>;
  /** The PDF buttons. */
  children?: React.ReactNode;
}) {
  const [t, tc] = await Promise.all([getTranslations("sending"), getTranslations("common")]);
  const live = [links[language], links.EN, links.TA].find((link) => link.live);
  return (
    <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
        {children}
        {canManage && live && (
          <>
            <CopyButton text={live.url} label={t("copyLink")} copiedLabel={tc("copied")} />
            <a href={live.url} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
              <ExternalLink aria-hidden />
              {t("openPage")}
            </a>
          </>
        )}
      </div>
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p>
            {links.views > 0 && links.lastViewedAt
              ? t("opened", { count: links.views, date: formatDay(links.lastViewedAt) })
              : live
                ? t("notOpened")
                : sent
                  ? null
                  : t("linkNone")}
            {links.until && live && <span className="block">{t("linkUntil", { date: formatDay(links.until) })}</span>}
            {sent && !live && <span className="block">{links.until ? t("linkEnded", { date: formatDay(links.until) }) : t("linkOffState")}</span>}
          </p>
          {live && <LinkOffButton action={switchOff} />}
        </div>
      )}
    </section>
  );
}
