"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Role } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";
import { NavCount } from "./nav-count";
import { countLabel, isActivePath, navFor, SIDEBAR_COOKIE, type NavCounts } from "./nav-items";

/** Desktop navigation (1024 px and up). Collapses to icons; the choice is kept in a cookie. */
export function Sidebar({
  role,
  counts,
  initiallyCollapsed,
}: {
  role: Role;
  counts: NavCounts;
  initiallyCollapsed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const items = navFor(role);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-[4.5rem]" : "w-64",
      )}
    >
      <div className="flex h-16 items-center gap-2.5 border-b px-5">
        <LogoMark />
        {!collapsed && <span className="text-lg font-semibold tracking-tight">{tc("appName")}</span>}
      </div>

      <nav className="flex-1 overflow-y-auto p-3" aria-label={t("menu")}>
        <ul className="space-y-0.5">
          {items.map((item, index) => {
            const Icon = item.icon;
            const label = t(item.key);
            const active = item.ready && isActivePath(pathname, item.href);
            const newGroup = index > 0 && items[index - 1].group !== item.group;
            const content = (
              <>
                <Icon className="size-5 shrink-0" aria-hidden />
                {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                {!collapsed && !item.ready && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {tc("soon")}
                  </span>
                )}
                <NavCount
                  count={counts[item.key] ?? 0}
                  label={t(countLabel(item.key), { count: counts[item.key] ?? 0 })}
                  className={cn(collapsed && "absolute top-0.5 right-0.5 h-4 min-w-4 px-1 text-[10px]")}
                />
              </>
            );
            const itemClass = cn(
              "relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
              collapsed && "justify-center px-0",
            );
            return (
              <Fragment key={item.key}>
                {newGroup && <li role="separator" className="mx-3 my-1.5 h-px bg-border" />}
                <li>
                  {item.ready ? (
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        itemClass,
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80 hover:bg-muted hover:text-sidebar-foreground",
                      )}
                    >
                      {content}
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      title={t("comingSoon")}
                      className={cn(itemClass, "cursor-default text-muted-foreground/70")}
                    >
                      {content}
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ul>
      </nav>

      <div className="border-t p-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? t("expand") : t("collapse")}
          title={collapsed ? t("expand") : undefined}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
          {!collapsed && t("collapse")}
        </button>
      </div>
    </aside>
  );
}
