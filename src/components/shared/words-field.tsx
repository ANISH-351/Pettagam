"use client";

import { useRef } from "react";
import { FormField, describedBy } from "@/components/shared/form-field";
import { QuickWords } from "@/components/shared/quick-words";
import { Textarea } from "@/components/ui/textarea";

/** A text box with ready words under it, for a note or a reason. */
export function WordsField({
  id,
  name,
  defaultValue,
  error,
  maxLength,
  label,
  placeholder,
  words,
}: {
  id: string;
  name: string;
  defaultValue: string;
  error?: string;
  maxLength: number;
  label: string;
  placeholder?: string;
  words: string[];
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="grid gap-2">
      <FormField id={id} label={label} error={error}>
        <Textarea
          ref={box}
          id={id}
          name={name}
          defaultValue={defaultValue}
          rows={2}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-16"
          aria-invalid={!!error}
          aria-describedby={describedBy(id, undefined, error)}
        />
      </FormField>
      <QuickWords label={label} words={words} target={box} />
    </div>
  );
}
