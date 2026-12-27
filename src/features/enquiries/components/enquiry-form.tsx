"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ChoiceButtons } from "@/components/shared/choice-buttons";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useServerCall } from "@/components/shared/use-server-call";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { RestoreCustomerButton } from "@/features/customers/components/delete-restore";
import type { FormState } from "@/lib/forms";
import { localPart } from "@/lib/phone";
import { checkEnquiryPhoneAction, createEnquiryAction, updateEnquiryAction, type EnquiryFormData } from "../actions";
import { enquiryHref } from "../list-url";
import type { StaffOption } from "../queries";
import { NOBODY, NO_CUSTOMER, type SameNumber } from "../same-number";
import { NAME_MAX, REQUIREMENT_MAX, type EnquiryFormField } from "../schemas";
import { ENQUIRY_SOURCES } from "../status";

export type EnquiryValues = Record<EnquiryFormField, string>;
type Customer = { id: string; name: string; city: string | null };

/** Quick add, and edit. Lives in a panel: see AddEnquiryPanel and EditEnquiryPanel. */
export function EnquiryForm({
  id,
  saved,
  forCustomer,
  linked,
  staff,
  canRestore,
  onDone,
}: {
  /** Missing when adding. */
  id?: string;
  saved: EnquiryValues;
  /** Adding from a customer's page: the enquiry is theirs. */
  forCustomer?: Customer;
  /** Editing: the customer it is linked to now. */
  linked?: Customer;
  /** Editing: who it can be given to. */
  staff?: StaffOption[];
  /** Owner: a deleted customer with the same number can be brought back. */
  canRestore: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("enquiries");
  const tc = useTranslations("common");
  const editing = id !== undefined;
  const initial: FormState<EnquiryFormData> = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(
    editing ? updateEnquiryAction : createEnquiryAction,
    initial,
    { onSuccess: onDone },
  );
  const fid = useFieldIds();
  // What the check on leaving the mobile field found, and the answer of the server it came after.
  const [typedSame, setTypedSame] = useState<{ after: unknown; same: SameNumber } | null>(null);
  const [, startCheck] = useServerCall({ quiet: true }); // the server checks it again on saving
  const notice = useRef<HTMLDivElement>(null);

  const values = (state.status === "error" && state.values ? state.values : saved) as EnquiryValues;
  const errors = state.fieldErrors ?? {};
  const field = (name: EnquiryFormField) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), undefined, errors[name]),
  });

  // "Whose number is this?" as soon as the mobile field is left.
  const checkPhone = () => {
    const form = formRef.current;
    if (!form) return;
    const phone = String(new FormData(form).get("phone") ?? "");
    if (phone.trim() === "" || (editing && phone === localPart(saved.phone))) {
      setTypedSame({ after: state, same: NOBODY });
      return;
    }
    startCheck(async () => {
      const same = await checkEnquiryPhoneAction({ phone, exceptId: id });
      setTypedSame({ after: state, same });
      // A known customer's name needs no typing.
      const owners = same.customers.filter((customer) => !customer.deleted);
      const name = formRef.current?.elements.namedItem("name");
      if (owners.length === 1 && name instanceof HTMLInputElement && name.value.trim() === "") {
        name.value = owners[0].name;
      }
    });
  };
  // The newest answer counts. After an error in another field the question stays as it was, or the
  // choice made there ("Someone else") would be lost.
  const same = typedSame?.after === state ? typedSame.same : (state.data?.same ?? typedSame?.same ?? NOBODY);
  const deletedOwners = forCustomer ? [] : same.customers.filter((customer) => customer.deleted);
  const owners: Customer[] = forCustomer ? [] : same.customers.filter((customer) => !customer.deleted);
  if (linked && !owners.some((customer) => customer.id === linked.id)) owners.unshift(linked);
  const pickedOwner = values.customerId || linked?.id || (owners.length === 1 ? owners[0].id : "");

  // After "Save", the question may be out of sight above the button.
  useEffect(() => {
    if (state.data?.same) notice.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  const withCity = (customer: Customer) => (customer.city ? `${customer.name} · ${customer.city}` : customer.name);

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      {/* Enter in a field presses the form's first submit button: this one, never "Add anyway" below. */}
      <button type="submit" hidden tabIndex={-1} aria-hidden />
      {editing && <input type="hidden" name="id" value={id} />}
      {forCustomer && <input type="hidden" name="forCustomerId" value={forCustomer.id} />}

      <PanelBody>
        <FormBanner message={state.status === "error" && !state.data?.same ? state.message : undefined} />
        {forCustomer && (
          <p className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2.5 text-sm font-medium text-secondary-foreground">
            <Building2 className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{t("forCustomer", { name: withCity(forCustomer) })}</span>
          </p>
        )}

        <FormField id={fid("name")} label={t("name")} error={errors.name}>
          <Input {...field("name")} required maxLength={NAME_MAX} autoComplete="off" enterKeyHint="next" />
        </FormField>
        <FormField id={fid("phone")} label={t("phone")} optionalLabel={tc("optional")} error={errors.phone}>
          <PhoneInput {...field("phone")} autoComplete="off" onBlur={checkPhone} />
        </FormField>

        <div ref={notice} className="grid gap-3 empty:hidden" aria-live="polite">
          {owners.length > 0 && (
            <div className="rounded-xl bg-secondary/60 p-3 ring-1 ring-foreground/10">
              <ChoiceButtons
                key={`${owners.map((customer) => customer.id).join()}-${pickedOwner}`}
                id={fid("customerId")}
                name="customerId"
                label={
                  owners.length > 1
                    ? t("numberOfMany", { count: owners.length })
                    : linked && same.customers.length === 0
                      ? t("customer")
                      : t("numberOfOne", { name: owners[0].name })
                }
                choices={[
                  ...owners.map((customer) => ({ value: customer.id, label: withCity(customer) })),
                  { value: NO_CUSTOMER, label: t("someoneElse") },
                ]}
                defaultValue={pickedOwner}
                error={errors.customerId}
                columns={1}
              />
            </div>
          )}
          {deletedOwners.map((customer) => (
            <div
              key={customer.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 p-3 text-sm text-slate-800 ring-1 ring-slate-500/20"
            >
              <p>{t("numberOfDeleted", { name: customer.name })}</p>
              {canRestore && <RestoreCustomerButton id={customer.id} name={customer.name} onRestored={checkPhone} />}
            </div>
          ))}
          {same.open.length > 0 && (
            <div role="alert" className="grid gap-2 rounded-xl bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-600/30">
              <p className="flex items-center gap-2 font-semibold">
                <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
                {t("sameOpenTitle")}
              </p>
              <ul className="grid gap-1">
                {same.open.map((enquiry) => (
                  <li key={enquiry.id} className="flex flex-wrap items-center justify-between gap-x-3">
                    <span className="min-w-0 text-sm break-words">
                      {t.rich("sameOpenLine", {
                        day: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
                        name: enquiry.name,
                        status: t(`statuses.${enquiry.status}`),
                        date: enquiry.date,
                        by: enquiry.by ?? tc("system"),
                      })}
                    </span>
                    <Link
                      href={enquiryHref(enquiry.id)}
                      className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {t("openIt")}
                    </Link>
                  </li>
                ))}
              </ul>
              <div>
                <SubmitButton name="confirmSame" value="1" variant="outline" pending={pending} className="bg-white">
                  {editing ? t("saveAnyway") : t("addAnyway")}
                </SubmitButton>
              </div>
            </div>
          )}
        </div>

        <FormField id={fid("requirement")} label={t("requirement")} optionalLabel={tc("optional")} error={errors.requirement}>
          <Textarea
            {...field("requirement")}
            rows={3}
            maxLength={REQUIREMENT_MAX}
            placeholder={t("requirementPlaceholder")}
            autoComplete="off"
          />
        </FormField>
        <ChoiceButtons
          id={fid("source")}
          name="source"
          label={t("source")}
          choices={ENQUIRY_SOURCES.map((source) => ({ value: source, label: t(`sources.${source}`) }))}
          defaultValue={values.source}
          error={errors.source}
        />
        {staff && (
          <FormField id={fid("assignedToId")} label={t("assignedTo")} error={errors.assignedToId}>
            <NativeSelect {...field("assignedToId")}>
              {staff.map((person) => (
                <NativeSelectOption key={person.id} value={person.id}>
                  {person.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormField>
        )}
      </PanelBody>

      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {editing ? tc("saveChanges") : t("save")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
