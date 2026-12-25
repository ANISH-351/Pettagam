"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { parseISODate } from "@/lib/dates";
import { createFollowUpAction, updateFollowUpAction, type FollowUpFormState } from "../actions";
import { quickDays } from "../due";
import type { SubjectOption } from "../queries";
import { NOTE_MAX, type FollowUpField } from "../schemas";
import { subjectValue } from "../subject";
import { DayField, NoteField, PersonField, type FormPeople } from "./form-parts";
import { SubjectLine, SubjectPicker } from "./subject-picker";

/** Add a follow-up, or change one. Lives in a panel: see follow-up-panels.tsx. */
export function FollowUpForm({
  id,
  saved,
  subject,
  current,
  me,
  people,
  today,
  canAddEnquiry,
  leaveTo,
  onDone,
}: FormPeople & {
  /** Missing when adding. */
  id?: string;
  /** What it has now; when adding, what it starts with. */
  saved?: Partial<Record<"note" | "dueDate" | "assignedToId", string>>;
  /** Whom it is about, when that is fixed; otherwise there is a search box. */
  subject?: SubjectOption;
  /** Changing: who has it now. */
  current?: { id: string; name: string };
  canAddEnquiry: boolean;
  /** Changing: where to go when someone gives it away and may no longer see it. */
  leaveTo?: string;
  onDone: () => void;
}) {
  const t = useTranslations("followUps");
  const tc = useTranslations("common");
  const editing = id !== undefined;
  const router = useRouter();
  const initial: FollowUpFormState = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(
    editing ? updateFollowUpAction : createFollowUpAction,
    initial,
    {
      onSuccess: ({ data }) => {
        if (!data?.gone || !leaveTo) return onDone();
        router.replace(leaveTo);
        router.refresh(); // the number on the menu too
      },
    },
  );
  const fid = useFieldIds();
  // Outside the <form>, which is made anew after an error: the choice must survive that.
  const [picked, setPicked] = useState<SubjectOption | null>(null);
  const about = subject ?? picked;

  const start: Record<FollowUpField, string> = {
    subject: "",
    note: "",
    dueDate: quickDays(parseISODate(today)!)[0].value,
    assignedToId: me,
    ...saved,
  };
  const values = { ...start, ...(state.status === "error" ? state.values : undefined) };
  const errors = state.fieldErrors ?? {};

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      {editing && <input type="hidden" name="id" value={id} />}
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        {subject ? (
          <div className="flex rounded-lg bg-secondary px-3 py-2.5 text-secondary-foreground">
            <input type="hidden" name="subject" value={subjectValue(subject)} />
            <SubjectLine subject={subject} />
          </div>
        ) : (
          <SubjectPicker
            id={fid("subject")}
            picked={picked}
            onPick={setPicked}
            canAddEnquiry={canAddEnquiry}
            error={picked ? undefined : errors.subject}
          />
        )}
        <NoteField
          id={fid("note")}
          name="note"
          defaultValue={values.note}
          error={errors.note}
          maxLength={NOTE_MAX}
        />
        <DayField
          id={fid("dueDate")}
          name="dueDate"
          label={t("day")}
          today={today}
          defaultValue={values.dueDate}
          error={errors.dueDate}
        />
        <PersonField
          id={fid("assignedToId")}
          name="assignedToId"
          me={me}
          people={people}
          kind={about?.kind ?? null}
          current={current}
          defaultValue={values.assignedToId}
          error={errors.assignedToId}
        />
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {editing ? tc("saveChanges") : t("save")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
