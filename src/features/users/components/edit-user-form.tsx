"use client";

import { useTranslations } from "next-intl";
import { FormBanner, FormSection } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import { IDLE } from "@/lib/forms";
import { updateUserAction } from "../actions";
import { UserFields, type UserValues } from "./user-fields";

export function EditUserForm({ id, saved, isSelf }: { id: string; saved: UserValues; isSelf: boolean }) {
  const t = useTranslations("users");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(updateUserAction, IDLE);
  const values = (state.status === "error" && state.values ? state.values : saved) as UserValues;

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid gap-5" noValidate>
      <input type="hidden" name="id" value={id} />
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <FormSection title={t("detailsSection")}>
        <UserFields values={values} errors={state.fieldErrors ?? {}} lockRole={isSelf} />
      </FormSection>
      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {tc("saveChanges")}
        </SubmitButton>
      </div>
    </form>
  );
}
