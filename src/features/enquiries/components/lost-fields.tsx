"use client";

import { useTranslations } from "next-intl";
import { ChoiceButtons } from "@/components/shared/choice-buttons";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { useFieldIds } from "@/components/shared/use-form";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/forms";
import { LOST_NOTE_MAX } from "../schemas";
import { LOST_REASONS } from "../status";

/** Why an enquiry or a quotation was lost: the same six reasons for both. */
export function LostFields({ state }: { state: FormState }) {
  const t = useTranslations("enquiries");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};
  return (
    <>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <ChoiceButtons
        id={fid("lostReason")}
        name="lostReason"
        label={t("lostReason")}
        choices={LOST_REASONS.map((reason) => ({ value: reason, label: t(`lostReasons.${reason}`) }))}
        defaultValue={values.lostReason}
        error={errors.lostReason}
      />
      <FormField id={fid("lostNote")} label={t("lostNote")} optionalLabel={tc("optional")} error={errors.lostNote}>
        <Textarea
          id={fid("lostNote")}
          name="lostNote"
          defaultValue={values.lostNote}
          rows={2}
          maxLength={LOST_NOTE_MAX}
          aria-invalid={!!errors.lostNote}
          aria-describedby={describedBy(fid("lostNote"), undefined, errors.lostNote)}
        />
      </FormField>
    </>
  );
}
