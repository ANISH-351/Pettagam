"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { DayChoice } from "@/components/shared/day-choice";
import { FormField, describedBy } from "@/components/shared/form-field";
import { WordsField } from "@/components/shared/words-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { addDays, parseISODate, toISODate } from "@/lib/dates";
import { MAX_DAYS_AHEAD, quickDays } from "../due";
import type { FollowUpPerson } from "../queries";
import type { SubjectKind } from "../subject";

// Fields that the add, change and done forms share.

/** Who is filling in the form, on which day, and who can be given a follow-up. */
export type FormPeople = { me: string; people: FollowUpPerson[]; today: string };

const NOTE_WORDS = ["call", "sendPrice", "sendSample", "askPayment"] as const;
const OUTCOME_WORDS = ["noAnswer", "willCall", "deciding", "priceHigh"] as const;

type TextProps = Omit<React.ComponentProps<typeof WordsField>, "label" | "placeholder" | "words">;

export function NoteField(props: TextProps) {
  const t = useTranslations("followUps");
  return (
    <WordsField
      {...props}
      label={t("note")}
      placeholder={t("notePlaceholder")}
      words={NOTE_WORDS.map((word) => t(`noteWords.${word}`))}
    />
  );
}

export function OutcomeField(props: TextProps) {
  const t = useTranslations("followUps");
  return (
    <WordsField
      {...props}
      label={t("outcome")}
      placeholder={t("outcomePlaceholder")}
      words={OUTCOME_WORDS.map((word) => t(`outcomeWords.${word}`))}
    />
  );
}

/** Tomorrow · In 3 days · In a week · another day, from today up to a year ahead. */
export function DayField({
  today,
  ...props
}: { today: string } & Pick<
  React.ComponentProps<typeof DayChoice>,
  "id" | "name" | "label" | "defaultValue" | "error" | "noneLabel" | "onChoose"
>) {
  const t = useTranslations("followUps");
  const date = parseISODate(today)!;
  return (
    <DayChoice
      {...props}
      quick={quickDays(date).map(({ days, value }) => ({ value, label: t(`quickDays.${days}`) }))}
      otherLabel={t("otherDay")}
      min={today}
      max={toISODate(addDays(date, MAX_DAYS_AHEAD))}
    />
  );
}

/**
 * Who does it. It starts on `defaultValue`, and goes back to the person filling in the form when
 * that person can't be given it (Accounts and an enquiry's follow-up). `current` is offered even if
 * they can't be given a new one, say because their login was turned off.
 */
export function PersonField({
  id,
  name,
  me,
  people,
  kind,
  current,
  defaultValue,
  error,
}: {
  id: string;
  name: string;
  me: string;
  people: FollowUpPerson[];
  kind: SubjectKind | null;
  current?: { id: string; name: string };
  defaultValue: string;
  error?: string;
}) {
  const t = useTranslations("followUps");
  const [chosen, setChosen] = useState(defaultValue);
  const allowed = people.filter((person) => kind !== "enquiry" || person.enquiries);
  const options: { id: string; name: string }[] =
    current && !allowed.some((person) => person.id === current.id) ? [current, ...allowed] : allowed;
  const value = options.some((person) => person.id === chosen) ? chosen : me;

  // A company with one login has nobody to choose.
  if (options.length === 1 && options[0].id === me) return <input type="hidden" name={name} value={me} />;
  return (
    <FormField id={id} label={t("assignedTo")} error={error}>
      <NativeSelect
        id={id}
        name={name}
        value={value}
        onChange={(event) => setChosen(event.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, undefined, error)}
      >
        {options.map((person) => (
          <NativeSelectOption key={person.id} value={person.id}>
            {person.id === me ? t("assignedToMe", { name: person.name }) : person.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </FormField>
  );
}
