"use client";

import { useActionState, useCallback, useEffect, useId, useRef } from "react";
import { toast } from "sonner";
import type { FormState } from "@/lib/forms";

// Next keeps the last few visited pages alive in the background (hidden with React's <Activity>)
// and shows them again as they were. Two things follow for forms:
// - the same field id (say "name") can be in the page twice, once hidden; labels and hints
//   would then point at the hidden copy. useFieldIds() gives ids unique to one form.
// - effects run again when a hidden page is shown again, so a "Saved ✓" toast from an effect
//   would pop up again. useFormAction() shows it once, when the action answers.

/** `fid("name")` → an id for the "name" field that no other form on the page uses. */
export function useFieldIds(): (name: string) => string {
  const prefix = useId();
  return useCallback((name: string) => `${prefix}${name}`, [prefix]);
}

const keys = new WeakMap<object, number>();
let lastKey = 0;

/** A number that changes whenever the action returns a new state. */
function keyFor(state: object): number {
  let key = keys.get(state);
  if (key === undefined) {
    key = ++lastKey;
    keys.set(state, key);
  }
  return key;
}

/**
 * useActionState for a form, plus what every form needs:
 * - the action's success message as a toast, once per submit;
 * - focus on the first field with an error;
 * - `formKey` for the <form>: after an action React resets the fields to their default values.
 *   Text fields take the new defaults, but selects, radios and checkboxes keep the ones they first
 *   had; a new key re-creates them, so they show what was typed (error) or saved (success).
 */
export function useFormAction<S extends FormState<unknown>>(
  action: (previous: S, formData: FormData) => Promise<S>,
  initial: S,
  options: { onSuccess?: (state: S) => void } = {},
) {
  const { onSuccess } = options;
  const [state, formAction, pending] = useActionState<S, FormData>(async (previous, formData) => {
    const next = await action(previous, formData);
    if (next.status === "success") {
      if (next.message) toast.success(next.message);
      onSuccess?.(next);
    }
    return next;
  }, initial as Awaited<S>); // S is a plain object, so Awaited<S> is S

  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef(state);
  useEffect(() => {
    if (handled.current === state) return; // shown again, not a new answer
    handled.current = state;
    if (state.status === "error") {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus();
    }
  }, [state]);

  return { state, formAction, pending, formRef, formKey: keyFor(state) };
}
