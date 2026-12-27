import { RefreshOnReturn } from "@/components/shared/refresh-on-return";
import { NoInternet } from "@/features/install/components/no-internet";
import type { CurrentUser } from "@/server/auth/current-user";
import { BottomNav } from "./bottom-nav";
import { LanguageToggle } from "./language-toggle";
import { LogoMark } from "./logo";
import { MobileMenu } from "./mobile-menu";
import type { NavCounts } from "./nav-items";
import { RestoreGuard } from "./restore-guard";
import { Sidebar } from "./sidebar";
import { UserMenu } from "./user-menu";

/**
 * Signed-in layout. Phones: top bar (company, language, menu) + bottom bar.
 * From 1024 px: collapsible sidebar + top bar with the user menu.
 */
export function AppShell({
  user,
  counts,
  sidebarCollapsed,
  children,
}: {
  user: Pick<CurrentUser, "name" | "role" | "companyName">;
  counts: NavCounts;
  sidebarCollapsed: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar role={user.role} counts={counts} initiallyCollapsed={sidebarCollapsed} />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <NoInternet />
          <header className="flex h-14 items-center gap-2 border-b bg-card/95 pr-2 pl-4 backdrop-blur supports-backdrop-filter:bg-card/85 sm:pr-4 lg:h-16 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <LogoMark className="size-7 lg:hidden" />
              <p className="truncate font-semibold">{user.companyName}</p>
            </div>
            <LanguageToggle />
            <div className="hidden lg:block">
              <UserMenu name={user.name} role={user.role} />
            </div>
            <div className="lg:hidden">
              <MobileMenu name={user.name} role={user.role} counts={counts} />
            </div>
          </header>
        </div>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          {children}
        </main>
      </div>

      <BottomNav role={user.role} counts={counts} />
      <RestoreGuard />
      <RefreshOnReturn />
    </div>
  );
}
