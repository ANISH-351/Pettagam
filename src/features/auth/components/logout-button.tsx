"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { logoutAction } from "../actions";

/**
 * Logs out, then loads the login page in full. An in-app move would leave this person's recent
 * pages alive in the background, where Back could bring them up for the next person.
 */
export function useLogout() {
  const [pending, startTransition] = useTransition();
  const logout = () =>
    startTransition(async () => {
      try {
        await logoutAction();
      } finally {
        window.location.replace("/login");
      }
    });
  return { pending, logout };
}

export function LogoutButton({ className }: { className?: string }) {
  const t = useTranslations("auth");
  const { pending, logout } = useLogout();
  return (
    <Button type="button" variant="ghost" className={className} disabled={pending} onClick={logout}>
      <LogOut aria-hidden />
      {t("logout")}
    </Button>
  );
}
