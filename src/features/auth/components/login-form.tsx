"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { troubleOf } from "@/components/shared/trouble";
import { useFieldIds } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import { loginAction, type LoginState } from "../actions";
import { PasswordInput } from "./password-input";

export function LoginForm({ next }: { next?: string }) {
  const t = useTranslations("auth.login");
  const tc = useTranslations("connection");
  const fid = useFieldIds();
  const [state, formAction, pending] = useActionState<LoginState, FormData>(async (previous, formData) => {
    let result: LoginState;
    try {
      result = await loginAction(previous, formData);
    } catch (error) {
      return { identifier: String(formData.get("identifier") ?? ""), error: tc(`button.${troubleOf(error)}`) };
    }
    // A full page load, not an in-app move: nothing from before the login (another person's
    // pages, the typed password) stays in the browser.
    if (result.redirectTo) window.location.replace(result.redirectTo);
    return result;
  }, {});
  const busy = pending || !!state.redirectTo;

  return (
    <form action={formAction} className="grid gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormBanner message={state.error} />

      <FormField id={fid("identifier")} label={t("identifier")} hint={t("identifierHint")}>
        <Input
          id={fid("identifier")}
          name="identifier"
          defaultValue={state.identifier}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          aria-describedby={describedBy(fid("identifier"), t("identifierHint"))}
        />
      </FormField>

      <FormField id={fid("password")} label={t("password")}>
        <PasswordInput id={fid("password")} name="password" autoComplete="current-password" required />
      </FormField>

      <SubmitButton size="lg" className="mt-1 w-full" pending={busy} pendingLabel={t("submitting")}>
        {t("submit")}
      </SubmitButton>
    </form>
  );
}
