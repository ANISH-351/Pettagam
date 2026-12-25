import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { requireUser } from "@/server/auth/current-user";

// Reads the session (and the URL) before rendering; a small page, so it may block.
export const instant = false;

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  const t = await getTranslations();
  const forced = user.mustChangePassword;

  return (
    <div className="w-full max-w-sm">
      {!forced && (
        <Link
          href="/"
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {t("common.back")}
        </Link>
      )}
      <h1 className="text-2xl font-semibold tracking-tight">
        {forced ? t("auth.changePassword.forcedTitle") : t("auth.changePassword.title")}
      </h1>
      <p className="mt-1 mb-5 text-muted-foreground">
        {forced ? t("auth.changePassword.forcedText") : t("auth.changePassword.otherDevices")}
      </p>
      <ChangePasswordForm />
      {forced && (
        <div className="mt-4 flex justify-center">
          <LogoutButton />
        </div>
      )}
    </div>
  );
}
