import Link from "next/link";
import { Building2, ChevronRight, History, KeyRound, LayoutDashboard, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

// Step 1 home: a greeting and the screens that exist so far. The dashboard cards come in step 11.
export default async function HomePage() {
  const { user } = await getAppContext();
  const t = await getTranslations();

  const links: { href: string; icon: LucideIcon; title: string; text: string }[] = [];
  if (can(user.role, "settings.manage")) {
    links.push({
      href: "/settings/company",
      icon: Building2,
      title: t("settings.menu.company"),
      text: t("settings.menu.companyText"),
    });
  }
  if (can(user.role, "users.manage")) {
    links.push({
      href: "/settings/users",
      icon: Users,
      title: t("settings.menu.users"),
      text: t("settings.menu.usersText"),
    });
  }
  if (can(user.role, "activity.view")) {
    links.push({
      href: "/activity",
      icon: History,
      title: t("settings.menu.activity"),
      text: t("settings.menu.activityText"),
    });
  }
  links.push({
    href: "/change-password",
    icon: KeyRound,
    title: t("auth.changePassword.title"),
    text: t("home.changePasswordText"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("home.greeting", { name: user.name })}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("home.roleLine", { role: t(`roles.${user.role}`), company: user.companyName })}
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
        <LayoutDashboard className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p>{t("home.dashboardSoon")}</p>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">{t("home.quickLinks")}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {links.map(({ href, icon: Icon, title, text }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-muted-foreground">{text}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
