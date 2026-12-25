"use client";

import { startTransition, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { ChoiceButtons } from "@/components/shared/choice-buttons";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUnsavedGuard } from "@/components/shared/use-unsaved-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CustomerPicker } from "@/features/documents/components/customer-picker";
import { nextOnEnter, SaveBar, sendByHand, useFreshStart, type FreshForm } from "@/features/documents/components/document-form";
import type { DocCustomer } from "@/features/documents/queries";
import type { FormState } from "@/lib/forms";
import { formatMoney, parseAmount, toDec } from "@/lib/money";
import { cn } from "@/lib/utils";
import { customerBillsAction, recordPaymentAction, type PaymentFormData } from "../actions";
import { workOut } from "../allocate";
import { paymentHref } from "../list-url";
import type { BillOption, CustomerBills } from "../queries";
import { ADVANCE_MODES, PAYMENT_NOTE_MAX, REFERENCE_MAX, type PAYMENT_FIELDS } from "../schemas";
import { badAmount, BillPicker, billsJson, toTicked, type BillPick } from "./bill-picker";

/** What the form starts from. */
export type PaymentStart = {
  /** Changes whenever the start does. */
  stamp: string;
  customer: DocCustomer | null;
  money: CustomerBills | null;
  /** The invoice the payment was started from: it is paid first. */
  first: string | null;
  /** The bills of the cancelled receipt that is recorded again. */
  ticked: string[] | null;
  again: string | null;
  values: Record<(typeof PAYMENT_FIELDS)[number], string>;
};

type FormProps = {
  start: PaymentStart;
  /** "YYYY-MM-DD", India time. */
  today: string;
  /** Accounts say why a discount was given. */
  discountNeedsNote: boolean;
};

export function PaymentForm({ start, ...props }: FormProps) {
  const { key, form } = useFreshStart(start);
  return <Form key={key} {...props} {...form} />;
}

const IDLE: FormState<PaymentFormData> = { status: "idle" };

/** Not crypto.randomUUID(): that one only works on https. */
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** The bill the payment was started from comes first, then the oldest. */
const inSequence = (bills: BillOption[], first: string | null) => [
  ...bills.filter(({ id }) => id === first),
  ...bills.filter(({ id }) => id !== first),
];

function Form({
  start,
  today,
  discountNeedsNote,
  dirty,
  finished,
  onTouched,
  onFinished,
  onLeave,
}: Omit<FormProps, "start"> & FreshForm<PaymentStart>) {
  const t = useTranslations("payments");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef } = useFormAction(recordPaymentAction, IDLE, {
    onSuccess: ({ data }) => {
      onFinished();
      if (data?.id) router.replace(paymentHref(data.id));
    },
  });
  const saving = pending || finished;
  useUnsavedGuard(dirty && !saving, t("leaveQuestion"), onLeave);
  const once = useRef<string | null>(null);

  // ── Amounts ──
  const [amount, setAmount] = useState(start.values.amount);
  const [tds, setTds] = useState(start.values.tdsAmount);
  const [discount, setDiscount] = useState(start.values.discountAmount);
  const [restIs, setRestIs] = useState<"TDS" | "DISCOUNT" | null>(null);
  // The answer was for another rest.
  const changeAmount = (text: string) => {
    setAmount(text);
    setRestIs(null);
  };

  // ── Customer, and what they have open ──
  const [customer, setCustomer] = useState(start.customer);
  const [money, setMoney] = useState(start.money);
  const [loadFailed, setLoadFailed] = useState(false);
  const [picks, setPicks] = useState<BillPick[] | null>(() => {
    const open = start.ticked?.filter((id) => start.money?.bills.some((bill) => bill.id === id)) ?? [];
    return open.length > 0 ? open.map((id) => ({ id, text: null })) : null;
  });
  const wanted = useRef(start.customer?.id);
  const pick = (next: DocCustomer | null) => {
    onTouched();
    setCustomer(next);
    setMoney(null);
    setPicks(null);
    setRestIs(null);
    setLoadFailed(false);
    wanted.current = next?.id;
    if (!next) return;
    startTransition(async () => {
      const found = await customerBillsAction(next.id).catch(() => null);
      if (wanted.current !== next.id) return; // someone else was picked meanwhile
      setMoney(found);
      setLoadFailed(found === null);
    });
  };

  // ── What that comes to ──
  const [moreOpen, setMoreOpen] = useState(start.values.tdsAmount !== "" || start.values.discountAmount !== "");
  const bills = money ? inSequence(money.bills, start.first) : [];
  const read = (text: string) => parseAmount(text) ?? toDec(0);
  const result = workOut({
    bills,
    picks: toTicked(picks),
    amount: read(amount),
    tds: read(tds),
    discount: read(discount),
    restIs,
  });
  const answer = result.ask ? restIs : null;
  const typedTooMuch = result.over.isNegative();
  const wrong = picks?.some((one) => badAmount(one, bills.find(({ id }) => id === one.id)?.left ?? "0")) ?? false;
  const deductionOpen = money !== null && !typedTooMuch && result.over.greaterThan(read(amount));
  const blocked = wrong || typedTooMuch || deductionOpen;
  // Without the bills everything would become an advance.
  const loading = customer !== null && money === null;
  const discountGiven = !result.discount.isZero();

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const doubts = state.status === "error" ? (state.data?.doubts ?? []) : [];
  const more = moreOpen || !!errors.tdsAmount || !!errors.discountAmount;

  // One tap for the usual amounts; two that are the same are offered once.
  const overdue = bills.filter((bill) => bill.daysOverdue > 0);
  const sumOf = (some: BillOption[]) => some.reduce((total, bill) => total.plus(bill.left), toDec(0));
  const quick = [
    ...(picks && picks.length > 0 ? [{ key: "ticked" as const, amount: sumOf(bills.filter(({ id }) => picks.some((one) => one.id === id))) }] : []),
    ...(!picks && start.first && bills[0]?.id === start.first ? [{ key: "thisBill" as const, amount: toDec(bills[0].left) }] : []),
    ...(overdue.length > 0 ? [{ key: "overdue" as const, amount: sumOf(overdue) }] : []),
    ...(bills.length > 0 ? [{ key: "everything" as const, amount: sumOf(bills) }] : []),
  ].filter((one, index, list) => list.findIndex((other) => other.amount.equals(one.amount)) === index);

  return (
    <form
      ref={formRef}
      noValidate
      onChange={onTouched}
      onKeyDown={nextOnEnter}
      onSubmit={(event) => {
        if (saving || blocked || loading) return event.preventDefault();
        sendByHand(event, formAction, (data) => {
          once.current ??= newKey();
          data.set("once", once.current);
          if (data.get("anyway")) for (const { key } of doubts) data.append("confirmed", key);
        });
      }}
      className="grid grid-cols-1 gap-5"
    >
      <input type="hidden" name="customerId" value={customer?.id ?? ""} />
      <input type="hidden" name="bills" value={billsJson(result.shares)} />
      {start.again && <input type="hidden" name="again" value={start.again} />}
      <FormBanner message={state.status === "error" && doubts.length === 0 ? state.message : undefined} />

      <FormSection title={td("customer")}>
        <CustomerPicker
          fid={fid}
          customer={customer}
          fixed={start.again !== null}
          added={null}
          note=""
          errors={customer ? {} : errors}
          duplicates={[]}
          canRestore={false}
          byPhone
          onPick={pick}
        />
        {money && <HeldLine money={money} />}
      </FormSection>

      <FormSection title={t("moneySection")}>
        <div className="grid gap-2">
          <AmountField fid={fid} name="amount" label={t("amount")} value={amount} onChange={changeAmount} error={errors.amount} large />
          {quick.length > 0 && (
            <div role="group" aria-label={t("amount")} className="flex flex-wrap gap-2">
              {quick.map((one) => (
                <Button
                  key={one.key}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 grow flex-col gap-0 py-1.5 sm:grow-0"
                  onClick={() => {
                    onTouched();
                    changeAmount(one.amount.toFixed(2));
                  }}
                >
                  <span>{t(`quick.${one.key}`)}</span>
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatMoney(one.amount)}</span>
                </Button>
              ))}
            </div>
          )}
        </div>
        <ChoiceButtons
          id={fid("mode")}
          name="mode"
          label={t("mode")}
          choices={ADVANCE_MODES.map((mode) => ({ value: mode, label: t(`modes.${mode}`) }))}
          defaultValue={start.values.mode}
          error={errors.mode}
        />
        {/* Side by side when both labels fit; in Tamil on a phone they don't. */}
        <div className="flex flex-wrap gap-4 *:flex-1 *:basis-32">
          <FormField id={fid("paymentDate")} label={t("date")} error={errors.paymentDate}>
            <Input
              id={fid("paymentDate")}
              type="date"
              name="paymentDate"
              defaultValue={start.values.paymentDate}
              max={today}
              aria-invalid={!!errors.paymentDate}
              aria-describedby={describedBy(fid("paymentDate"), undefined, errors.paymentDate)}
            />
          </FormField>
          <FormField id={fid("reference")} label={t("reference")} optionalLabel={tc("optional")} error={errors.reference}>
            <Input
              id={fid("reference")}
              name="reference"
              defaultValue={start.values.reference}
              maxLength={REFERENCE_MAX}
              autoComplete="off"
              aria-invalid={!!errors.reference}
              aria-describedby={describedBy(fid("reference"), undefined, errors.reference)}
            />
          </FormField>
        </div>
      </FormSection>

      {customer && (
        <FormSection title={t("whichBills")}>
          {!money ? (
            loadFailed ? (
              <div className="grid justify-items-start gap-2">
                <p className="text-sm text-muted-foreground">{t("billsFailed")}</p>
                <Button type="button" variant="outline" onClick={() => pick(customer)}>
                  {t("tryAgain")}
                </Button>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {tc("loading")}
              </p>
            )
          ) : bills.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noOpenBills", { name: customer.name })}</p>
          ) : (
            <BillPicker
              fid={fid}
              bills={bills}
              picks={picks}
              shares={result}
              onChange={(next) => {
                onTouched();
                setPicks(next);
                setRestIs(null);
              }}
            />
          )}

          <div className="grid gap-3 empty:hidden" aria-live="polite">
            {typedTooMuch && <p className="text-sm text-destructive">{t("typedTooMuch", { amount: formatMoney(result.over.abs()) })}</p>}
            {!typedTooMuch && !deductionOpen && result.over.greaterThan(0) && (
              <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground tabular-nums">
                {t("staysAdvance", { amount: formatMoney(result.over) })}
              </p>
            )}
            {deductionOpen && <p className="text-sm text-destructive">{t("problems.deductionWithoutBill")}</p>}
          </div>

          {result.ask && (
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">{t("restQuestion", { amount: formatMoney(result.short) })}</legend>
              <div className="grid grid-cols-3 gap-2">
                {([null, "TDS", "DISCOUNT"] as const).map((option) => (
                  <label
                    key={option ?? "OPEN"}
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border bg-card px-2 py-2 text-center text-[0.9375rem] leading-snug transition-colors has-checked:border-primary has-checked:bg-secondary has-checked:font-medium has-checked:text-secondary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name={fid("restIs")}
                      checked={answer === option}
                      onChange={() => setRestIs(option)}
                      className="sr-only"
                    />
                    {t(`rest.${option ?? "OPEN"}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </FormSection>
      )}

      <FormSection>
        <details open={more} onToggle={(event) => setMoreOpen(event.currentTarget.open)} className="group">
          <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            <span className="min-w-0 flex-1">{t("deductions")}</span>
            {!result.tds.plus(result.discount).isZero() && (
              <span className="text-sm font-normal text-muted-foreground tabular-nums">{formatMoney(result.tds.plus(result.discount))}</span>
            )}
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-4 min-[22rem]:grid-cols-2">
            <AmountField
              fid={fid}
              name="tdsAmount"
              label={t("tds")}
              hint={t("tdsHint")}
              value={answer === "TDS" ? result.tds.toFixed(2) : tds}
              onChange={(text) => {
                setTds(text);
                if (restIs === "TDS") setRestIs(null);
              }}
              error={errors.tdsAmount}
            />
            <AmountField
              fid={fid}
              name="discountAmount"
              label={t("discount")}
              hint={t("discountHint")}
              value={answer === "DISCOUNT" ? result.discount.toFixed(2) : discount}
              onChange={(text) => {
                setDiscount(text);
                if (restIs === "DISCOUNT") setRestIs(null);
              }}
              error={errors.discountAmount}
            />
          </div>
        </details>
        <FormField
          id={fid("note")}
          label={discountGiven && discountNeedsNote ? t("noteDiscount") : t("note")}
          optionalLabel={discountGiven && discountNeedsNote ? undefined : tc("optional")}
          error={errors.note}
        >
          <Textarea
            id={fid("note")}
            name="note"
            defaultValue={start.values.note}
            rows={2}
            maxLength={PAYMENT_NOTE_MAX}
            className="min-h-16"
            aria-invalid={!!errors.note}
            aria-describedby={describedBy(fid("note"), undefined, errors.note)}
          />
        </FormField>
      </FormSection>

      {doubts.length > 0 && (
        <div role="alert" className="grid gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
            {t("doubts.title")}
          </p>
          <ul className="grid gap-2 text-sm wrap-anywhere">
            {doubts.map(({ key, text }) => (
              <li key={key}>{text}</li>
            ))}
          </ul>
          <Button type="submit" name="anyway" value="1" variant="outline" className="justify-self-start bg-white" disabled={saving}>
            {t("doubts.saveAnyway")}
          </Button>
        </div>
      )}
      {blocked && (
        <p role="alert" className="text-sm text-destructive">
          {te("formHasErrors")}
        </p>
      )}

      <SaveBar>
        <SubmitButton size="lg" pending={saving} disabled={loading} pendingLabel={tc("saving")} className="w-full sm:w-auto">
          {t("save")}
        </SubmitButton>
      </SaveBar>
    </form>
  );
}

/** Money of theirs that we already hold. */
function HeldLine({ money: { held } }: { money: CustomerBills }) {
  const t = useTranslations("payments");
  const total = toDec(held.free).plus(held.forOrders);
  if (total.isZero()) return null;
  return (
    <p className="text-sm text-muted-foreground tabular-nums">
      {t("advanceWithYou", { amount: formatMoney(total) })}
      {held.orders.length > 0 && ` · ${t("advanceForOrders", { amount: formatMoney(held.forOrders), orders: held.orders.join(", ") })}`}
    </p>
  );
}

function AmountField({
  fid,
  name,
  label,
  hint,
  value,
  onChange,
  error,
  large = false,
}: {
  fid: (name: string) => string;
  name: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
  large?: boolean;
}) {
  return (
    <FormField id={fid(name)} label={label} hint={hint} error={error}>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden>
          ₹
        </span>
        <Input
          id={fid(name)}
          name={name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          inputMode="decimal"
          maxLength={18}
          autoComplete="off"
          className={cn("pl-7 tabular-nums", large && "text-lg")}
          aria-invalid={!!error}
          aria-describedby={describedBy(fid(name), hint, error)}
        />
      </div>
    </FormField>
  );
}
