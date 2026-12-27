"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Info, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/forms";
import { expectedGarmentRate, GST_RATES } from "@/lib/gst";
import { parseAmount } from "@/lib/money";
import { nameKey } from "@/lib/text";
import { isUnit, UNITS } from "@/lib/units";
import { checkItemNameAction, createItemAction, updateItemAction, type ItemFormData } from "../actions";
import { editItemHref } from "../list-url";
import type { SameNameItem } from "../queries";
import { CATEGORY_MAX, cleanHsn, ITEM_NAME_MAX, type ItemField } from "../schemas";
import { RestoreItemButton } from "./delete-restore";

export type ItemValues = Record<ItemField, string>;

export const EMPTY_ITEM: ItemValues = {
  name: "",
  unit: "PCS",
  gstRate: "", // picked every time: a wrong tax rate must never be saved by accident
  defaultRate: "",
  hsnCode: "",
  category: "",
  description: "",
};

const MORE_FIELDS: ItemField[] = ["hsnCode", "category", "description"];

/** The add and edit form. A page gives `returnTo`; a dialog (say, inside a quotation) onSaved and onCancel. */
export function ItemForm({
  id,
  saved = EMPTY_ITEM,
  unitLocked = false,
  categories,
  hsnCodes,
  returnTo = "/items",
  onSaved,
  onCancel,
  onUse,
}: {
  /** Missing when adding a new item. */
  id?: string;
  saved?: ItemValues;
  /** Used in a document: the unit stays as it is. */
  unitLocked?: boolean;
  categories: string[];
  hsnCodes: string[];
  returnTo?: string;
  onSaved?: (id: string) => void;
  onCancel?: () => void;
  /** In a dialog: takes the item that already has this name, instead of opening its page. */
  onUse?: (id: string) => void;
}) {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tu = useTranslations("units");
  const td = useTranslations("documents");
  const router = useRouter();
  const editing = id !== undefined;
  const initial: FormState<ItemFormData> = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(
    editing ? updateItemAction : createItemAction,
    initial,
    {
      onSuccess: (next) => {
        if (onSaved && next.data?.id) onSaved(next.data.id);
        else router.replace(returnTo);
      },
    },
  );
  const fid = useFieldIds();
  // What is typed now, and what the name check found, since the last answer of the server.
  const [typed, setTyped] = useState<{ after: unknown; values: ItemValues } | null>(null);
  const [nameCheck, setNameCheck] = useState<{ after: unknown; item: SameNameItem | null } | null>(null);
  const [, startCheck] = useServerCall({ quiet: true }); // the server checks it again on saving

  const values = (state.status === "error" && state.values ? state.values : saved) as ItemValues;
  const errors = state.fieldErrors ?? {};
  const now = typed?.after === state ? typed.values : values;
  const found = nameCheck?.after === state ? nameCheck.item : (state.data?.sameName ?? null);
  // Typing another name clears the message at once.
  const sameName = found && nameKey(now.name) === nameKey(found.name) ? found : null;
  const nameTaken = sameName !== null && !sameName.deleted;
  const nameError = found ? undefined : errors.name;

  const field = (name: ItemField, hint?: string) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });

  const checkName = () => {
    if (editing && nameKey(now.name) === nameKey(saved.name)) return setNameCheck({ after: state, item: null });
    if (!now.name.trim()) return;
    startCheck(async () => {
      setNameCheck({ after: state, item: await checkItemNameAction({ name: now.name, exceptId: id }) });
    });
  };

  const garmentRate =
    now.gstRate === ""
      ? null
      : expectedGarmentRate({
          hsnCode: cleanHsn(now.hsnCode),
          unit: now.unit,
          gstRate: now.gstRate,
          rate: parseAmount(now.defaultRate),
        });
  const moreOpen = MORE_FIELDS.some((name) => values[name] !== "" || errors[name]);
  const rateHint = t("defaultRateHint");

  return (
    <form
      ref={formRef}
      key={formKey}
      action={formAction}
      onChange={(event) => {
        const data = new FormData(event.currentTarget);
        const next = Object.fromEntries(
          Object.keys(EMPTY_ITEM).map((name) => [name, String(data.get(name) ?? "")]),
        ) as ItemValues;
        setTyped({ after: state, values: next });
      }}
      className="grid grid-cols-1 gap-5"
      noValidate
    >
      {/* Enter in a field presses the form's first submit button: this one, never "Add as a new item" below. */}
      <button type="submit" hidden tabIndex={-1} aria-hidden />
      {editing && <input type="hidden" name="id" value={id} />}
      <FormBanner message={state.status === "error" && !state.data?.sameName ? state.message : undefined} />

      <FormSection>
        <FormField id={fid("name")} label={t("name")} hint={t("nameHint")} error={nameError}>
          <Input
            {...field("name", t("nameHint"))}
            required
            maxLength={ITEM_NAME_MAX}
            autoComplete="off"
            aria-invalid={!!nameError || nameTaken}
            aria-describedby={sameName ? fid("sameName") : describedBy(fid("name"), t("nameHint"), nameError)}
            onBlur={checkName}
          />
        </FormField>

        {sameName && (
          <div
            id={fid("sameName")}
            role="alert"
            className="grid gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30"
          >
            <p className="flex items-center gap-2 font-medium">
              <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
              {sameName.deleted ? t("sameNameDeleted") : t("sameName")}
            </p>
            <div className="flex flex-wrap gap-2">
              {sameName.deleted ? (
                <>
                  <RestoreItemButton id={sameName.id} name={sameName.name} />
                  <SubmitButton
                    name="confirmNew"
                    value="1"
                    variant="outline"
                    pending={pending}
                    className="h-auto min-h-11 bg-white py-2 whitespace-normal"
                  >
                    {t("addAnyway")}
                  </SubmitButton>
                </>
              ) : onUse ? (
                <Button type="button" variant="outline" className="h-auto min-h-11 bg-white py-2 whitespace-normal" onClick={() => onUse(sameName.id)}>
                  {td("useItem", { name: sameName.name })}
                </Button>
              ) : (
                <Link
                  href={editItemHref(sameName.id)}
                  className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t("open", { name: sameName.name })}
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id={fid("unit")} label={t("unit")} hint={unitLocked ? t("unitLocked") : undefined} error={errors.unit}>
            {/* A disabled field isn't sent, so the locked unit goes along hidden. */}
            {unitLocked && <input type="hidden" name="unit" value={saved.unit} />}
            <NativeSelect
              {...field("unit", unitLocked ? t("unitLocked") : undefined)}
              name={unitLocked ? undefined : "unit"}
              disabled={unitLocked}
            >
              {UNITS.map((unit) => (
                <NativeSelectOption key={unit} value={unit}>
                  {tu(unit)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormField>
          <FormField id={fid("gstRate")} label={t("gstRate")} error={errors.gstRate}>
            <NativeSelect {...field("gstRate")} required>
              <NativeSelectOption value="">{t("pickGstRate")}</NativeSelectOption>
              {GST_RATES.map((rate) => (
                <NativeSelectOption key={rate} value={rate}>
                  {t("gstOption", { rate })}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormField>
        </div>

        <FormField id={fid("defaultRate")} label={t("defaultRate")} hint={rateHint} optionalLabel={tc("optional")} error={errors.defaultRate}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden>
              ₹
            </span>
            <Input
              {...field("defaultRate", rateHint)}
              inputMode="decimal"
              maxLength={20}
              autoComplete="off"
              className="pr-18 pl-7 tabular-nums"
            />
            {isUnit(now.unit) && (
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground" aria-hidden>
                / {tu(now.unit)}
              </span>
            )}
          </div>
        </FormField>

        {garmentRate && (
          <p role="status" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
            <Info className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
            {t("garmentHint", { expected: garmentRate })}
          </p>
        )}
      </FormSection>

      <details open={moreOpen} className="group rounded-xl bg-card ring-1 ring-foreground/10">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold select-none sm:px-5 [&::-webkit-details-marker]:hidden">
          {tc("moreDetails")}
          <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="grid grid-cols-1 gap-4 border-t p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id={fid("hsnCode")} label={t("hsnCode")} hint={t("hsnHint")} optionalLabel={tc("optional")} error={errors.hsnCode}>
              <Input
                {...field("hsnCode", t("hsnHint"))}
                inputMode="numeric"
                maxLength={12}
                autoComplete="off"
                list={hsnCodes.length > 0 ? fid("hsnCodes") : undefined}
                className="tabular-nums"
              />
            </FormField>
            <FormField id={fid("category")} label={t("category")} hint={t("categoryHint")} optionalLabel={tc("optional")} error={errors.category}>
              <Input
                {...field("category", t("categoryHint"))}
                maxLength={CATEGORY_MAX}
                autoComplete="off"
                list={categories.length > 0 ? fid("categories") : undefined}
              />
            </FormField>
          </div>
          <FormField
            id={fid("description")}
            label={t("descriptionField")}
            hint={t("descriptionHint")}
            optionalLabel={tc("optional")}
            error={errors.description}
          >
            <Textarea {...field("description", t("descriptionHint"))} rows={3} maxLength={500} />
          </FormField>
          <Suggestions id={fid("hsnCodes")} values={hsnCodes} />
          <Suggestions id={fid("categories")} values={categories} />
        </div>
      </details>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button type="button" variant="ghost" size="lg" onClick={onCancel}>
            {tc("cancel")}
          </Button>
        ) : (
          <Link href={returnTo} className={buttonVariants({ variant: "ghost", size: "lg" })}>
            {tc("cancel")}
          </Link>
        )}
        <SubmitButton size="lg" className="sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {editing ? tc("saveChanges") : t("add")}
        </SubmitButton>
      </div>
    </form>
  );
}

/** What this company already uses, offered while typing. */
function Suggestions({ id, values }: { id: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <datalist id={id}>
      {values.map((value) => (
        <option key={value} value={value} />
      ))}
    </datalist>
  );
}
