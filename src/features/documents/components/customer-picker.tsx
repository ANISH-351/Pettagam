"use client";

import { useState } from "react";
import { Loader2, Search, TriangleAlert, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormField, describedBy } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { StateSelect } from "@/components/shared/state-select";
import { useLiveSearch } from "@/components/shared/use-live-search";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkDuplicatesAction } from "@/features/customers/actions";
import { RestoreCustomerButton } from "@/features/customers/components/delete-restore";
import type { DuplicateMatch } from "@/features/customers/queries";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import { formatPhone } from "@/lib/phone";
import { docCustomerAction, searchDocCustomersAction } from "../actions";
import type { DocCustomer } from "../queries";

export type NewCustomerValues = { name: string; phone: string; gstin: string; stateCode: string };

const detailOf = (customer: DocCustomer) =>
  [customer.city, customer.phone && formatPhone(customer.phone)].filter(Boolean).join(" · ");

/**
 * Whom a document is for: found by name or mobile, or added on the spot with only a name, a mobile, a
 * GSTIN and a state. A new customer is saved together with the document. Without `onAdd` (the
 * Supervisor) only customers from the list can be picked, by name.
 */
export function CustomerPicker({
  fid,
  customer,
  fixed,
  added,
  note,
  errors,
  duplicates,
  canRestore,
  byPhone = false,
  onPick,
  onAdd,
}: {
  fid: (name: string) => string;
  customer: DocCustomer | null;
  /** Already sent to them, or asked for by them: the customer stays. */
  fixed: boolean;
  /** The new customer that is being typed; null while one is picked from the list. */
  added: NewCustomerValues | null;
  /** Shown above the new customer's fields. */
  note: string;
  errors: Record<string, string>;
  /** What the server found on saving. */
  duplicates: DuplicateMatch[];
  canRestore: boolean;
  /** Without `onAdd`: the person may see mobile numbers, and search by them. */
  byPhone?: boolean;
  onPick: (customer: DocCustomer | null) => void;
  onAdd?: (values: NewCustomerValues | null) => void;
}) {
  const t = useTranslations("documents");

  if (customer) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-secondary py-2 pr-2 pl-3 text-secondary-foreground">
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block font-medium">{customer.name}</span>
          <span className="block text-sm opacity-75">{detailOf(customer) || (onAdd && t("noPhone"))}</span>
        </span>
        {!fixed && (
          <Button type="button" variant="ghost" onClick={() => onPick(null)}>
            {t("customerChange")}
          </Button>
        )}
      </div>
    );
  }
  if (added && onAdd) {
    return (
      <NewCustomer {...{ fid, values: added, note, errors, canRestore, onPick }} serverDuplicates={duplicates} onChange={onAdd} />
    );
  }
  return <FindCustomer {...{ fid, onPick, onAdd }} byPhone={byPhone || onAdd !== undefined} error={errors.customerId ?? errors.name} />;
}

function FindCustomer({
  fid,
  error,
  byPhone,
  onPick,
  onAdd,
}: {
  fid: (name: string) => string;
  error?: string;
  byPhone: boolean;
  onPick: (customer: DocCustomer) => void;
  onAdd?: (values: NewCustomerValues) => void;
}) {
  const t = useTranslations("documents");
  const { text, setText, searching, shown, shownText, failed } = useLiveSearch(searchDocCustomersAction, 2);
  // "98765 43210" typed into the search is the new customer's mobile, anything else the name.
  const isNumber = /^[\d\s+-]+$/.test(text.trim());

  return (
    <div className="grid gap-2">
      <FormField id={fid("findCustomer")} label={t("customerSearch")} error={error && t(onAdd ? "customerPick" : "customerPickOnly")}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id={fid("findCustomer")}
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={t(byPhone ? "customerPlaceholder" : "customerPlaceholderName")}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={100}
            aria-invalid={!!error}
            aria-describedby={describedBy(fid("findCustomer"), undefined, error)}
            className="pl-9"
          />
          {searching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
          )}
        </div>
      </FormField>
      <div className="grid gap-2 empty:hidden" aria-live="polite">
        {shown && shown.length > 0 && (
          <ul className="divide-y rounded-lg border bg-card">
            {shown.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  className="grid min-h-12 w-full content-center px-3 py-2 text-left wrap-anywhere transition-colors outline-none hover:bg-muted focus-visible:bg-secondary"
                  onClick={() => onPick(option)}
                >
                  <span className="font-medium">{option.name}</span>
                  {detailOf(option) && <span className="text-sm text-muted-foreground">{detailOf(option)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {shownText !== null && !searching && !shown?.length && (
          <p className="text-sm text-muted-foreground">{failed ? t("searchFailed") : t("customerNone", { q: shownText })}</p>
        )}
      </div>
      {onAdd && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() =>
            onAdd({ name: isNumber ? "" : text.trim(), phone: isNumber ? text.trim() : "", gstin: "", stateCode: "" })
          }
        >
          <UserPlus aria-hidden />
          {t("customerNew")}
        </Button>
      )}
    </div>
  );
}

function NewCustomer({
  fid,
  values,
  note,
  errors,
  serverDuplicates,
  canRestore,
  onPick,
  onChange,
}: {
  fid: (name: string) => string;
  values: NewCustomerValues;
  note: string;
  errors: Record<string, string>;
  serverDuplicates: DuplicateMatch[];
  canRestore: boolean;
  onPick: (customer: DocCustomer) => void;
  onChange: (values: NewCustomerValues | null) => void;
}) {
  const t = useTranslations("documents");
  const tc = useTranslations("customers");
  const tCommon = useTranslations("common");
  // The newest answer counts: the check on leaving a field, or the server's on saving.
  const [checked, setChecked] = useState<{ after: DuplicateMatch[]; matches: DuplicateMatch[] } | null>(null);
  // "This is someone else" holds for this number and GSTIN only.
  const numbers = `${values.phone}|${values.gstin}`;
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [checking, look] = useServerCall({ quiet: true }); // the server checks it again on saving
  const [taking, call] = useServerCall();
  const pending = checking || taking;
  const matches = checked?.after === serverDuplicates ? checked.matches : serverDuplicates;
  const isConfirmed = confirmed === numbers;

  const check = () =>
    look(async () => {
      const found =
        values.phone || values.gstin
          ? await checkDuplicatesAction({ phone: values.phone, whatsappPhone: "", gstin: values.gstin })
          : [];
      setChecked({ after: serverDuplicates, matches: found });
    });
  const take = (id: string) =>
    call(async () => {
      const customer = await docCustomerAction(id);
      if (customer) onPick(customer);
      else setChecked({ after: serverDuplicates, matches: matches.filter((match) => match.id !== id) });
    });
  const gstin = cleanGstin(values.gstin);
  const stateFromGstin = isValidGstin(gstin) ? gstin.slice(0, 2) : null;

  return (
    <div className="grid gap-4">
      {isConfirmed && <input type="hidden" name="confirmDuplicate" value="1" />}
      <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm wrap-anywhere text-secondary-foreground">{note}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={fid("name")} label={tc("name")} error={errors.name}>
          <Input
            id={fid("name")}
            name="name"
            value={values.name}
            onChange={(event) => onChange({ ...values, name: event.target.value })}
            maxLength={120}
            autoComplete="off"
            aria-invalid={!!errors.name}
            aria-describedby={describedBy(fid("name"), undefined, errors.name)}
          />
        </FormField>
        <FormField id={fid("phone")} label={tc("phone")} optionalLabel={tCommon("optional")} error={errors.phone}>
          <PhoneInput
            id={fid("phone")}
            name="phone"
            defaultValue={values.phone}
            onChange={(event) => onChange({ ...values, phone: event.target.value })}
            onBlur={check}
            autoComplete="off"
            aria-invalid={!!errors.phone}
            aria-describedby={describedBy(fid("phone"), undefined, errors.phone)}
          />
        </FormField>
        <FormField id={fid("gstin")} label={tc("gstin")} optionalLabel={tCommon("optional")} error={errors.gstin}>
          <Input
            id={fid("gstin")}
            name="gstin"
            value={values.gstin}
            onChange={(event) => onChange({ ...values, gstin: event.target.value })}
            onBlur={check}
            maxLength={20}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="uppercase"
            aria-invalid={!!errors.gstin}
            aria-describedby={describedBy(fid("gstin"), undefined, errors.gstin)}
          />
        </FormField>
        <FormField id={fid("stateCode")} label={tc("state")} hint={tc("stateHint")} error={errors.stateCode}>
          <StateSelect
            id={fid("stateCode")}
            name="stateCode"
            currentCode={stateFromGstin ?? values.stateCode}
            value={stateFromGstin ?? values.stateCode}
            onChange={(event) => onChange({ ...values, stateCode: event.target.value })}
            aria-invalid={!!errors.stateCode}
            aria-describedby={describedBy(fid("stateCode"), tc("stateHint"), errors.stateCode)}
          />
        </FormField>
      </div>

      {matches.length > 0 && !isConfirmed && (
        <div role="alert" className="grid gap-3 rounded-lg bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-600/30">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
            {tc("duplicateTitle")}
          </p>
          <ul className="grid gap-2">
            {matches.map((match) => (
              <li key={match.id} className="grid justify-items-start gap-1.5 text-sm wrap-anywhere">
                {match.deleted
                  ? tc("duplicateDeleted", { name: match.name })
                  : tc(match.reason === "phone" ? "duplicatePhone" : "duplicateGstin", { name: match.name })}
                {!match.deleted ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 bg-white py-2 whitespace-normal"
                    disabled={pending}
                    onClick={() => take(match.id)}
                  >
                    {t("useCustomer", { name: match.name })}
                  </Button>
                ) : (
                  canRestore && <RestoreCustomerButton id={match.id} name={match.name} />
                )}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 justify-self-start bg-white py-2 whitespace-normal"
            onClick={() => setConfirmed(numbers)}
          >
            {t("someoneElse")}
          </Button>
        </div>
      )}
      <Button type="button" variant="ghost" className="justify-self-start" onClick={() => onChange(null)}>
        <Search aria-hidden />
        {t("customerFromList")}
      </Button>
    </div>
  );
}
