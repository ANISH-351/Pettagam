"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, LogOut, Menu, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useLogout } from "@/features/auth/components/logout-button";
import { NOT_IN_APP } from "@/features/install/not-in-app";
import type { Role } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { NavCount } from "./nav-count";
import { bottomNavFor, countLabel, isActivePath, navFor, type NavCounts } from "./nav-items";
import { Avatar } from "./user-menu";

/** Phones: every screen the role allows (beyond the bottom bar), plus account actions. */
export function MobileMenu({ name, role, counts }: { name: string; role: Role; counts: NavCounts }) {
  const t = useTranslations();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { pending, logout } = useLogout();
  const items = navFor(role);
  // A number on an item that isn't in the bottom bar would only be seen with the menu open.
  const inBottomBar = new Set<string>(bottomNavFor(role).map((item) => item.key));
  const hidden = items.flatMap(({ key }) => (counts[key] && !inBottomBar.has(key) ? [{ key, count: counts[key] }] : []));
  const outOfSight = hidden.reduce((sum, { count }) => sum + count, 0);

  const rowClass =
    "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium transition-colors";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={[t("nav.more"), ...hidden.map(({ key, count }) => t(`nav.${countLabel(key)}`, { count }))].join(", ")}
          />
        }
      >
        <Menu className="size-6" aria-hidden />
        <NavCount count={outOfSight} label="" className="absolute top-0 right-0 ring-2 ring-card" />
      </SheetTrigger>
      <SheetContent side="right" closeLabel={t("common.close")} className="w-[85vw] max-w-sm gap-0 p-0">
        <SheetHeader className="flex-row items-center gap-3 border-b pr-14">
          <Avatar name={name} />
          <div className="min-w-0">
            <SheetTitle className="truncate">{name}</SheetTitle>
            <SheetDescription>{t(`roles.${role}`)}</SheetDescription>
          </div>
        </SheetHeader>

        <nav className="flex-1 overflow-y-auto p-2" aria-label={t("nav.menu")}>
          <ul className="space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const active = item.ready && isActivePath(pathname, item.href);
              return (
                <li key={item.key}>
                  {item.ready ? (
                    <SheetClose
                      nativeButton={false}
                      render={<Link href={item.href} aria-current={active ? "page" : undefined} />}
                      className={cn(rowClass, active ? "bg-secondary text-secondary-foreground" : "hover:bg-muted")}
                    >
                      <Icon className="size-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-left">{t(`nav.${item.key}`)}</span>
                      <NavCount
                        count={counts[item.key] ?? 0}
                        label={t(`nav.${countLabel(item.key)}`, { count: counts[item.key] ?? 0 })}
                      />
                    </SheetClose>
                  ) : (
                    <button
                      type="button"
                      className={cn(rowClass, "text-muted-foreground")}
                      onClick={() => toast(t("nav.comingSoon"))}
                    >
                      <Icon className="size-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-left">{t(`nav.${item.key}`)}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{t("common.soon")}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-0.5 border-t p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <SheetClose nativeButton={false} render={<Link href="/install" />} className={cn(rowClass, "hover:bg-muted", NOT_IN_APP)}>
            <Smartphone className="size-5 shrink-0" aria-hidden />
            {t("install.menu")}
          </SheetClose>
          <SheetClose nativeButton={false} render={<Link href="/change-password" />} className={cn(rowClass, "hover:bg-muted")}>
            <KeyRound className="size-5 shrink-0" aria-hidden />
            {t("auth.changePassword.title")}
          </SheetClose>
          <button
            type="button"
            disabled={pending}
            className={cn(rowClass, "text-destructive hover:bg-red-50")}
            onClick={logout}
          >
            <LogOut className="size-5 shrink-0" aria-hidden />
            {t("auth.logout")}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
