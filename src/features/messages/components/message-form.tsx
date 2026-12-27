"use client";

import { useRef, useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { describedBy, FormBanner, FormField, FormSection } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Language } from "@/generated/prisma/enums";
import { IDLE } from "@/lib/forms";
import { saveMessageAction } from "../actions";
import {
  fillTemplate,
  inBrackets,
  PLACEHOLDERS,
  TEMPLATE_MAX,
  type MessageKey,
  type Placeholder,
  type ValuesOf,
} from "../placeholders";
import type { MessageTexts } from "../queries";

/** One message in both languages, each with a live preview of what arrives. */
export function MessageForm<K extends MessageKey>({
  messageKey,
  texts,
  sample,
}: {
  messageKey: K;
  texts: MessageTexts;
  /** What stands in the preview. */
  sample: ValuesOf<K>;
}) {
  const t = useTranslations("settings.messages");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(saveMessageAction, IDLE);
  const kept = state.status === "error" ? state.values : undefined;

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid grid-cols-1 gap-5" noValidate>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <input type="hidden" name="key" value={messageKey} />
      <FormSection title={t(`names.${messageKey as MessageKey}`)} description={t("insertHint")}>
        {(["EN", "TA"] as const).map((language) => (
          <TextField
            key={language}
            messageKey={messageKey}
            language={language}
            saved={kept?.[language] ?? texts[language].text}
            original={texts[language].original}
            sample={sample}
            error={state.fieldErrors?.[language]}
          />
        ))}
      </FormSection>
      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {tc("save")}
        </SubmitButton>
      </div>
    </form>
  );
}

function TextField<K extends MessageKey>({
  messageKey,
  language,
  saved,
  original,
  sample,
  error,
}: {
  messageKey: K;
  language: Language;
  saved: string;
  original: string;
  sample: ValuesOf<K>;
  error?: string;
}) {
  const t = useTranslations("settings.messages");
  const tl = useTranslations("languages");
  const fid = useFieldIds();
  const [text, setText] = useState(saved);
  const field = useRef<HTMLTextAreaElement>(null);
  const lang = language === "TA" ? "ta" : "en";

  const insert = (name: Placeholder) => {
    const area = field.current;
    if (!area) return;
    area.focus();
    area.setRangeText(inBrackets(name), area.selectionStart, area.selectionEnd, "end");
    setText(area.value);
  };

  return (
    <div className="grid grid-cols-1 gap-4 border-t pt-4 first:border-t-0 first:pt-0 md:grid-cols-2">
      <div className="grid min-w-0 content-start gap-3">
        <FormField id={fid(language)} label={t("text", { language: tl(language) })} error={error}>
          <Textarea
            ref={field}
            id={fid(language)}
            name={language}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={6}
            maxLength={TEMPLATE_MAX}
            lang={lang}
            aria-invalid={!!error}
            aria-describedby={describedBy(fid(language), undefined, error)}
            className="wrap-anywhere"
          />
        </FormField>
        <div className="grid gap-2" role="group" aria-label={t("insert")}>
          <p className="text-sm text-muted-foreground" aria-hidden>
            {t("insert")}
          </p>
          <div className="flex flex-wrap gap-2">
            {PLACEHOLDERS[messageKey].map((name) => (
              <Button key={name} type="button" variant="outline" className="px-3" onClick={() => insert(name)}>
                <Plus aria-hidden />
                {t(`placeholders.${name}`)}
              </Button>
            ))}
          </div>
        </div>
        {text !== original && (
          <Button type="button" variant="ghost" className="-ml-2 justify-self-start px-2" onClick={() => setText(original)}>
            <RotateCcw aria-hidden />
            {t("reset")}
          </Button>
        )}
      </div>
      <div className="grid min-w-0 content-start gap-1.5">
        <p className="text-sm font-medium">{t(messageKey === "DAILY_SUMMARY" ? "previewOwn" : "preview")}</p>
        <p lang={lang} className="rounded-xl rounded-tl-none bg-emerald-50 p-3 wrap-anywhere whitespace-pre-line text-emerald-950 ring-1 ring-emerald-600/20">
          {fillTemplate(messageKey, text, sample)}
        </p>
      </div>
    </div>
  );
}
