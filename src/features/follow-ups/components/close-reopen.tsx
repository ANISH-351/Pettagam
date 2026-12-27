"use client";

import { useState } from "react";
import { Loader2, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { IDLE } from "@/lib/forms";
import { closeFollowUpAction, reopenFollowUpAction } from "../actions";
import { OUTCOME_MAX } from "../schemas";

/** "Not needed": closes a follow-up without a call, and asks why. */
export function NotNeededButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("followUps");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <X aria-hidden />
        {t("notNeeded")}
      </Button>
      <BottomPanel open={open} onClose={() => setOpen(false)} title={t("notNeededTitle")} description={name} startTyping>
        <NotNeededForm id={id} onDone={() => setOpen(false)} />
      </BottomPanel>
    </>
  );
}

function NotNeededForm({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useTranslations("followUps");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(closeFollowUpAction, IDLE, { onSuccess: onDone });
  const fid = useFieldIds();
  const error = state.fieldErrors?.reason;
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <FormField id={fid("reason")} label={t("reason")} error={error}>
          <Textarea
            id={fid("reason")}
            name="reason"
            defaultValue={state.values?.reason}
            rows={2}
            maxLength={OUTCOME_MAX}
            placeholder={t("reasonPlaceholder")}
            aria-invalid={!!error}
            aria-describedby={describedBy(fid("reason"), undefined, error)}
          />
        </FormField>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {t("saveNotNeeded")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}

/** "Open again": undoes Done or Not needed. */
export function ReopenButton({ id }: { id: string }) {
  const t = useTranslations("followUps");
  const [pending, call] = useServerCall();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() =>
        call(async () => {
          const result = await reopenFollowUpAction(id);
          if (result.status === "success") toast.success(result.message);
          else toast.error(result.message);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
      {t("openAgain")}
    </Button>
  );
}
