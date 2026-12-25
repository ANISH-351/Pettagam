import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Building2, ChevronRight, History, Landmark, MessageCircle, ScrollText, UserCog } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function SettingsPage() {
  const { user } = await getAppContext();
  if (!can(user.role, "settings.manage")) return <NoAccess />;
  const t = await getTranslations();

  const items: { href: string; icon: LucideIcon; title: string; text: string; ready: boolean }[] = [
    { href: "/settings/company", icon: Building2, title: t("settings.menu.company"), text: t("settings.menu.companyText"), ready: true },
    { href: "/settings/bank", icon: Landmark, title: t("settings.menu.bank"), text: t("settings.menu.bankText"), ready: true },
    { href: "/settings/documents", icon: ScrollText, title: t("settings.menu.documents"), text: t("settings.menu.documentsText"), ready: true },
    { href: "/settings/messages", icon: MessageCircle, title: t("settings.menu.messages"), text: t("settings.menu.messagesText"), ready: true },
    { href: "/settings/users", icon: UserCog, title: t("settings.menu.users"), text: t("settings.menu.usersText"), ready: true },
    { href: "/activity", icon: History, title: t("settings.menu.activity"), text: t("settings.menu.activityText"), ready: true },
  ];

  return (
    <>
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {items.map(({ href, icon: Icon, title, text, ready }) => {
          const body = (
            <>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
            </>
          );
          return (
            <li key={href}>
              {ready ? (
                <Link href={href} className="flex min-h-16 items-center gap-3 p-4 transition-colors hover:bg-muted/50">
                  {body}
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              ) : (
                <div className="flex min-h-16 items-center gap-3 p-4 opacity-60" aria-disabled="true">
                  {body}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {t("common.soon")}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
