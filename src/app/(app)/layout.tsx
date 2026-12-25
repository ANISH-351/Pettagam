import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { AppShell } from "@/components/layout/app-shell";
import { HtmlLang } from "@/components/layout/html-lang";
import { SIDEBAR_COOKIE } from "@/components/layout/nav-items";
import { Toaster } from "@/components/ui/sonner";
import { dueCount } from "@/features/follow-ups/queries";
import { todayIST } from "@/lib/dates";
import { getAppContext } from "@/server/auth/current-user";

// The signed-in area checks the session and the database before it renders, so it can't be
// served as an instant static shell (Cache Components). Each page has a loading.tsx skeleton.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user, db } = await getAppContext();
  const [locale, followUps] = await Promise.all([getLocale(), dueCount(db, user, todayIST())]);
  const sidebarCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";

  return (
    <NextIntlClientProvider>
      <div lang={locale}>
        <AppShell user={user} counts={{ followUps }} sidebarCollapsed={sidebarCollapsed}>
          {children}
        </AppShell>
      </div>
      <Toaster position="top-center" />
      <HtmlLang lang={locale} />
    </NextIntlClientProvider>
  );
}
