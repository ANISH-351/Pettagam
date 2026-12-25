"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { IDLE } from "@/lib/forms";
import { changePasswordAction } from "../actions";
import { PasswordInput } from "./password-input";

export function ChangePasswordForm() {
  const t = useTranslations("auth.changePassword");
  const tc = useTranslations("common");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef } = useFormAction(changePasswordAction, IDLE, {
    onSuccess: () => router.replace("/"),
  });
  const errors = state.fieldErrors ?? {};

  return (
    <form ref={formRef} action={formAction} className="grid gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10" noValidate>
      <FormField id={fid("currentPassword")} label={t("current")} error={errors.currentPassword}>
        <PasswordInput
          id={fid("currentPassword")}
          name="currentPassword"
          autoComplete="current-password"
          required
          aria-invalid={!!errors.currentPassword}
          aria-describedby={describedBy(fid("currentPassword"), undefined, errors.currentPassword)}
        />
      </FormField>
      <FormField id={fid("newPassword")} label={t("new")} hint={t("newHint")} error={errors.newPassword}>
        <PasswordInput
          id={fid("newPassword")}
          name="newPassword"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={!!errors.newPassword}
          aria-describedby={describedBy(fid("newPassword"), t("newHint"), errors.newPassword)}
        />
      </FormField>
      <FormField id={fid("confirmPassword")} label={t("confirm")} error={errors.confirmPassword}>
        <PasswordInput
          id={fid("confirmPassword")}
          name="confirmPassword"
          autoComplete="new-password"
          required
          aria-invalid={!!errors.confirmPassword}
          aria-describedby={describedBy(fid("confirmPassword"), undefined, errors.confirmPassword)}
        />
      </FormField>
      <SubmitButton size="lg" className="mt-1 w-full" pending={pending} pendingLabel={tc("saving")}>
        {t("submit")}
      </SubmitButton>
    </form>
  );
}
