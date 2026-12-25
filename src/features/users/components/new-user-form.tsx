"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FormBanner, FormSection } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FormState } from "@/lib/forms";
import { createUserAction, type LoginShare } from "../actions";
import { LoginShareCard } from "./login-share-card";
import { UserFields, type UserValues } from "./user-fields";

const START: FormState<LoginShare> = { status: "idle" };

/** "Add another" starts a fresh form (new key = new action state). */
export function NewUserForm() {
  const [round, setRound] = useState(0);
  return <NewUserRound key={round} onAddAnother={() => setRound((n) => n + 1)} />;
}

function NewUserRound({ onAddAnother }: { onAddAnother: () => void }) {
  const t = useTranslations("users");
  const locale = useLocale();
  const { state, formAction, pending, formRef, formKey } = useFormAction(createUserAction, START);

  if (state.status === "success" && state.data) {
    return (
      <LoginShareCard share={state.data} title={t("created", { name: state.data.name })}>
        <Button type="button" variant="outline" onClick={onAddAnother}>
          <UserPlus aria-hidden />
          {t("addAnother")}
        </Button>
        <Link href="/settings/users" className={buttonVariants({ variant: "ghost" })}>
          {t("backToList")}
        </Link>
      </LoginShareCard>
    );
  }

  // New staff start with the screen language the owner is using now.
  const empty: UserValues = { name: "", phone: "", email: "", role: "SALES", language: locale === "ta" ? "TA" : "EN" };
  const values = (state.values as UserValues | undefined) ?? empty;
  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid gap-5" noValidate>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <FormSection>
        <UserFields values={values} errors={state.fieldErrors ?? {}} />
        <p className="text-sm text-muted-foreground">{t("tempPasswordHint")}</p>
      </FormSection>
      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={t("creating")}>
          <UserPlus aria-hidden />
          {t("create")}
        </SubmitButton>
      </div>
    </form>
  );
}
