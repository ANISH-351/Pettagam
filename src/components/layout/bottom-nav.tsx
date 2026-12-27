"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Role } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { NavCount } from "./nav-count";
import { bottomNavFor, countLabel, isActiveInBottomBar, type NavCounts } from "./nav-items";

/** Phone navigation: up to 5 items for the user's role, fixed to the bottom of the screen. */
export function BottomNav({ role, counts }: { role: Role; counts: NavCounts }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  // Short labels: a fifth of a 360 px screen has no room for, say, "வாடிக்கையாளர்".
  const tShort = useTranslations("bottomNav");
  const items = bottomNavFor(role);

  return (
    <nav
      aria-label={t("menu")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-card/85 lg:hidden"
    >
      <ul
        className="mx-auto grid max-w-lg"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.ready && isActiveInBottomBar(pathname, item, items);
          const className = cn(
            "flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] leading-tight font-medium transition-colors",
            active ? "text-primary" : "text-muted-foreground",
            !item.ready && "opacity-55",
          );
          const content = (
            <>
              <span
                className={cn(
                  "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                  active && "bg-secondary",
                )}
              >
                <Icon className="size-5" aria-hidden />
                <NavCount
                  count={counts[item.key] ?? 0}
                  label={t(countLabel(item.key), { count: counts[item.key] ?? 0 })}
                  className="absolute -top-1 left-7 ring-2 ring-card"
                />
              </span>
              <span className="max-w-full truncate">{tShort(item.key)}</span>
            </>
          );
          return (
            <li key={item.key} className="min-w-0">
              {item.ready ? (
                <Link href={item.href} aria-current={active ? "page" : undefined} className={className}>
                  {content}
                </Link>
              ) : (
                <button type="button" className={className} onClick={() => toast(t("comingSoon"))}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
