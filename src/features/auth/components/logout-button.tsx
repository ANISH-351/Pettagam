"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { troubleOf } from "@/components/shared/trouble";
import { Button } from "@/components/ui/button";
import { logoutAction } from "../actions";

/**
 * Logs out, then loads the login page in full. An in-app move would leave this person's recent
 * pages alive in the background, where Back could bring them up for the next person. Without an answer
 * nobody is logged out, and the message says so.
 */
export function useLogout() {
  const t = useTranslations("connection");
  const [pending, startTransition] = useTransition();
  const logout = () =>
    startTransition(async () => {
      try {
        await logoutAction();
      } catch (error) {
        const trouble = troubleOf(error);
        // A page older than the app can't log out this way; loaded again, it can.
        if (trouble === "updated") return window.location.reload();
        toast.error(t(trouble === "offline" ? "stillLoggedIn" : "button.failed"));
        return;
      }
      window.location.replace("/login");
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
