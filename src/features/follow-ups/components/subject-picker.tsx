"use client";

import Link from "next/link";
import { Building2, FileText, Loader2, MessageSquarePlus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormField } from "@/components/shared/form-field";
import { useLiveSearch } from "@/components/shared/use-live-search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchSubjectsAction } from "../actions";
import type { SubjectOption } from "../queries";
import { subjectValue } from "../subject";

const ICONS = { customer: Building2, enquiry: MessageSquarePlus, quotation: FileText };
const MIN_LETTERS = 2;

/** The customer, enquiry or quotation a follow-up is for, as one line. */
export function SubjectLine({ subject, showKind = false }: { subject: SubjectOption; showKind?: boolean }) {
  const t = useTranslations("followUps");
  const Icon = ICONS[subject.kind];
  const detail = [showKind ? t(`kind.${subject.kind}`) : null, subject.detail].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 wrap-anywhere">
        <span className="font-medium">{subject.name}</span>
        {detail && <span className="line-clamp-2 text-sm opacity-75">{detail}</span>}
      </span>
    </span>
  );
}

/** Finds the customer or open enquiry by name or mobile, as you type. */
export function SubjectPicker({
  id,
  picked,
  onPick,
  canAddEnquiry,
  error,
}: {
  id: string;
  picked: SubjectOption | null;
  onPick: (subject: SubjectOption | null) => void;
  canAddEnquiry: boolean;
  error?: string;
}) {
  const t = useTranslations("followUps");
  const { text, setText, searching, shown, shownText, failed } = useLiveSearch(searchSubjectsAction, MIN_LETTERS);

  if (picked) {
    return (
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">{t(canAddEnquiry ? "who" : "whoCustomer")}</p>
        <input type="hidden" name="subject" value={subjectValue(picked)} />
        <div className="flex items-center gap-2 rounded-lg bg-secondary py-1.5 pr-1.5 pl-3 text-secondary-foreground">
          <SubjectLine subject={picked} />
          <Button type="button" variant="ghost" onClick={() => onPick(null)}>
            {t("whoChange")}
          </Button>
        </div>
      </div>
    );
  }

  const answered = shownText !== null && !searching;
  return (
    <div className="grid gap-2">
      <FormField id={id} label={t(canAddEnquiry ? "who" : "whoCustomer")} error={error}>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id={id}
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            // Enter would send the form.
            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            placeholder={t("whoPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={100}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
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
              <li key={subjectValue(option)}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center px-3 py-2 transition-colors outline-none hover:bg-muted focus-visible:bg-secondary"
                  onClick={() => onPick(option)}
                >
                  <SubjectLine subject={option} showKind={canAddEnquiry} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {answered && !shown?.length && (
          <p className="text-sm text-muted-foreground">{failed ? t("whoFailed") : t("whoNone", { q: shownText })}</p>
        )}
        {answered && canAddEnquiry && (
          <Link
            href="/enquiries?add=1"
            className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <MessageSquarePlus className="size-4" aria-hidden />
            {t("whoNew")}
          </Link>
        )}
      </div>
    </div>
  );
}
