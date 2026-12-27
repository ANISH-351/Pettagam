"use client";

import Link from "next/link";
import { ChevronDown, KeyRound, LogOut, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLogout } from "@/features/auth/components/logout-button";
import { NOT_IN_APP } from "@/features/install/not-in-app";
import type { Role } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
      {initials(name)}
    </span>
  );
}

/** Desktop: name and role, change password, log out. */
export function UserMenu({ name, role }: { name: string; role: Role }) {
  const t = useTranslations();
  const { pending, logout } = useLogout();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium hover:bg-muted">
        <Avatar name={name} />
        <span className="max-w-40 truncate">{name}</span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-2">
            <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
            <span className="block text-xs font-normal">{t(`roles.${role}`)}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={cn("min-h-10 px-2", NOT_IN_APP)} render={<Link href="/install" />}>
          <Smartphone aria-hidden />
          {t("install.menu")}
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-10 px-2" render={<Link href="/change-password" />}>
          <KeyRound aria-hidden />
          {t("auth.changePassword.title")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-10 px-2"
          variant="destructive"
          disabled={pending}
          onClick={logout}
        >
          <LogOut aria-hidden />
          {t("auth.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
