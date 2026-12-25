"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanelFor } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { IDLE } from "@/lib/forms";
import { finishFollowUpAction } from "../actions";
import { NOTE_MAX, OUTCOME_MAX, type DoneField } from "../schemas";
import type { SubjectKind } from "../subject";
import { DayField, NoteField, OutcomeField, PersonField, type FormPeople } from "./form-parts";

export type OpenFollowUp = { id: string; name: string; note: string; kind: SubjectKind; assignedToId: string | null };

/** Opens the "What happened?" panel of the same screen (which needs a <DonePanel>). */
export function DoneButton({
  id,
  name,
  ...props
}: { id: string; name: string } & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const t = useTranslations("followUps");
  const { show } = useUrlPanelFor("done");
  return (
    <Button type="button" {...props} aria-label={t("doneName", { name })} onClick={() => show(id)}>
      <Check aria-hidden />
      {t("done")}
    </Button>
  );
}

/** Mark done, and plan the next one, at `?done=<id>`: for the open follow-ups on this screen. */
export function DonePanel({ rows, ...people }: FormPeople & { rows: OpenFollowUp[] }) {
  const t = useTranslations("followUps");
  const { id, close } = useUrlPanelFor("done");
  const target = rows.find((row) => row.id === id);
  // Once saved, the follow-up leaves the list; the panel still shows it while it slides away.
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const shown = target ?? last;

  return (
    <BottomPanel
      open={target !== undefined}
      onClose={close}
      title={t("doneTitle")}
      description={shown && <span className="line-clamp-2 wrap-anywhere">{`${shown.name} · ${shown.note}`}</span>}
    >
      {shown && <DoneForm key={shown.id} followUp={shown} {...people} onDone={close} />}
    </BottomPanel>
  );
}

function DoneForm({
  followUp,
  me,
  people,
  today,
  onDone,
}: FormPeople & { followUp: OpenFollowUp; onDone: () => void }) {
  const t = useTranslations("followUps");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(finishFollowUpAction, IDLE, {
    onSuccess: onDone,
  });
  const fid = useFieldIds();
  const [planNext, setPlanNext] = useState(false);

  const start: Record<DoneField, string> = {
    outcome: "",
    nextDate: "",
    nextNote: followUp.note,
    nextAssignedToId: followUp.assignedToId ?? me,
  };
  const given = state.status === "error" ? state.values : undefined;
  // Without a next one, its fields weren't in the form: their empty answers must not replace the
  // text and the person of this follow-up.
  const values: Record<DoneField, string> =
    given?.nextDate === "" ? { ...start, outcome: given.outcome ?? "" } : { ...start, ...given };
  const errors = state.fieldErrors ?? {};

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={followUp.id} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <OutcomeField
          id={fid("outcome")}
          name="outcome"
          defaultValue={values.outcome}
          error={errors.outcome}
          maxLength={OUTCOME_MAX}
        />
        <div className="grid gap-4 border-t pt-4">
          <DayField
            id={fid("nextDate")}
            name="nextDate"
            label={t("next")}
            noneLabel={t("nextNone")}
            today={today}
            defaultValue={values.nextDate}
            error={errors.nextDate}
            onChoose={setPlanNext}
          />
          {planNext && (
            <>
              <NoteField
                id={fid("nextNote")}
                name="nextNote"
                defaultValue={values.nextNote}
                error={errors.nextNote}
                maxLength={NOTE_MAX}
              />
              <PersonField
                id={fid("nextAssignedToId")}
                name="nextAssignedToId"
                me={me}
                people={people}
                kind={followUp.kind}
                defaultValue={values.nextAssignedToId}
                error={errors.nextAssignedToId}
              />
            </>
          )}
        </div>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {planNext ? t("saveDoneNext") : t("saveDone")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
