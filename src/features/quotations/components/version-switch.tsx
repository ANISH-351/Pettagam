import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { quoteHref, type QuoteListView, type QuoteTab } from "../list-url";

/** v1 | v2 above the quotation, and a line that says so while an older one is shown. */
export function VersionSwitch({
  id,
  versions,
  shown,
  current,
  list,
  tab,
}: {
  id: string;
  versions: { revision: number; sentAt: Date | null }[];
  shown: number;
  current: number;
  list: QuoteListView;
  tab: QuoteTab;
}) {
  const t = useTranslations("quotations");
  const href = (revision: number) => quoteHref(id, { list, tab, v: revision === current ? undefined : revision });
  return (
    <>
      <nav aria-label={t("versionsLabel")}>
        <ul className="flex flex-wrap gap-2">
          {versions.map(({ revision, sentAt }) => (
            <li key={revision}>
              <Link
                href={href(revision)}
                scroll={false}
                aria-current={revision === shown ? "true" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium",
                  revision === shown ? "border-primary bg-secondary text-secondary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                {t("versionName", { version: revision })}
                {!sentAt && <span className="font-normal text-muted-foreground">({t("versionDraft")})</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {shown !== current && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-600/30">
          {t("oldVersion", { version: shown, newest: current })}
          <Link href={href(current)} scroll={false} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            {t("showNewest", { newest: current })}
          </Link>
        </p>
      )}
    </>
  );
}
