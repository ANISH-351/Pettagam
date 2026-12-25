"use client";

import { useState } from "react";
import { KeyRound, UserCheck, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormSection } from "@/components/shared/form-field";
import { resetPasswordAction, setUserActiveAction, type LoginShare } from "../actions";
import { LoginShareCard } from "./login-share-card";

/** Reset password and turn login off / on, each behind a confirmation. */
export function UserAccess({
  userId,
  name,
  isActive,
  openFollowUps,
}: {
  userId: string;
  name: string;
  isActive: boolean;
  /** Named in the question before turning the login off: they stay under this name. */
  openFollowUps: number;
}) {
  const t = useTranslations("users");
  const tc = useTranslations("common");
  const [share, setShare] = useState<LoginShare | null>(null);

  return (
    <FormSection title={t("accessSection")}>
      {share && <LoginShareCard share={share} title={t("resetDone", { name })} />}
      <div className="flex flex-wrap gap-2">
        {isActive && (
          <ConfirmDialog
            triggerLabel={t("resetPassword")}
            triggerIcon={<KeyRound aria-hidden />}
            title={t("resetTitle", { name })}
            description={t("resetText")}
            confirmLabel={t("resetPassword")}
            cancelLabel={tc("cancel")}
            onConfirm={async () => {
              const result = await resetPasswordAction(userId);
              if (result.status === "success" && result.data) setShare(result.data);
              else toast.error(result.message);
            }}
          />
        )}
        {isActive ? (
          <ConfirmDialog
            triggerLabel={t("deactivate")}
            triggerIcon={<UserX aria-hidden />}
            triggerVariant="ghost"
            triggerClassName="text-destructive hover:bg-red-50 hover:text-destructive"
            title={t("deactivateTitle", { name })}
            description={[
              t("deactivateText"),
              ...(openFollowUps > 0 ? [t("deactivateFollowUps", { count: openFollowUps })] : []),
            ].join(" ")}
            confirmLabel={t("deactivate")}
            cancelLabel={tc("cancel")}
            destructive
            onConfirm={async () => {
              const result = await setUserActiveAction(userId, false);
              if (result.status === "success") {
                setShare(null);
                toast.success(result.message);
              } else toast.error(result.message);
            }}
          />
        ) : (
          <ConfirmDialog
            triggerLabel={t("activate")}
            triggerIcon={<UserCheck aria-hidden />}
            title={t("activateTitle", { name })}
            description={t("activateText")}
            confirmLabel={t("activate")}
            cancelLabel={tc("cancel")}
            onConfirm={async () => {
              const result = await setUserActiveAction(userId, true);
              if (result.status === "success") toast.success(result.message);
              else toast.error(result.message);
            }}
          />
        )}
      </div>
    </FormSection>
  );
}
