"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChoiceButtons } from "@/components/shared/choice-buttons";
import { Input } from "@/components/ui/input";
import { formatWithWeekday, parseISODate } from "@/lib/dates";

/** "Another day" was chosen but no date yet. It isn't a date, so the server asks for one. */
const OTHER = "other";
const NONE = "none";

/**
 * A day in one tap ("Tomorrow", "In a week"), or any date. The chosen day is written out with its
 * weekday: the phone's own date box may show month and day the American way. The form gets
 * "YYYY-MM-DD", or "" for `noneLabel`. With `defaultValue=""` and no `noneLabel` nothing is chosen yet.
 */
export function DayChoice({
  id,
  name,
  label,
  quick,
  otherLabel,
  noneLabel,
  min,
  max,
  defaultValue,
  error,
  onChoose,
}: {
  id: string;
  name: string;
  label: React.ReactNode;
  /** The one-tap days, "YYYY-MM-DD". */
  quick: { value: string; label: React.ReactNode }[];
  otherLabel: string;
  /** Offers "no day" as the first choice. */
  noneLabel?: React.ReactNode;
  min?: string;
  max?: string;
  defaultValue: string;
  error?: string;
  /** Told whether a day is wanted (false only for `noneLabel`). */
  onChoose?: (wanted: boolean) => void;
}) {
  const tc = useTranslations("common");
  const start =
    defaultValue === ""
      ? noneLabel
        ? NONE
        : ""
      : quick.some(({ value }) => value === defaultValue)
        ? defaultValue
        : OTHER;
  const [choice, setChoice] = useState(start);
  const [other, setOther] = useState(start === OTHER && defaultValue !== OTHER ? defaultValue : "");

  const value = choice === NONE ? "" : choice === OTHER ? other || OTHER : choice;
  const date = parseISODate(value);

  return (
    <div className="grid gap-2">
      <ChoiceButtons
        id={`${id}-choice`}
        name={`${name}-choice`}
        label={label}
        choices={[
          ...(noneLabel ? [{ value: NONE, label: noneLabel }] : []),
          ...quick,
          { value: OTHER, label: otherLabel },
        ]}
        defaultValue={start}
        error={choice === "" ? error : undefined}
        onChoose={(next) => {
          setChoice(next);
          onChoose?.(next !== NONE);
        }}
      />
      <input type="hidden" name={name} value={value} />
      {choice === OTHER && (
        <Input
          id={id}
          type="date"
          aria-label={otherLabel}
          value={other}
          min={min}
          max={max}
          onChange={(event) => setOther(event.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      )}
      {error && choice !== "" ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        date && (
          <p className="text-sm font-medium tabular-nums" aria-live="polite">
            {formatWithWeekday(date, tc)}
          </p>
        )
      )}
    </div>
  );
}
