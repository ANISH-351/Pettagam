// What a Server Action returns to a form that uses useActionState.

export type FormState<Data = undefined> = {
  status: "idle" | "success" | "error";
  /** A translated message for a toast or a banner. */
  message?: string;
  /** Translated errors, by field name. */
  fieldErrors?: Record<string, string>;
  /**
   * What was submitted (or saved), so the fields keep their text after React resets the form.
   * Fields use `defaultValue={values.x ?? saved.x}`.
   */
  values?: Record<string, string>;
  data?: Data;
};

export const IDLE: FormState = { status: "idle" };

/** Reads text fields from FormData; a missing field becomes "". */
export function readForm<K extends string>(formData: FormData, keys: readonly K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const key of keys) {
    const value = formData.get(key);
    out[key] = typeof value === "string" ? value : "";
  }
  return out;
}
