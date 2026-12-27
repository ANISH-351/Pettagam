"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2Off, MessageCircle, TriangleAlert, UserPen } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/form-field";
import { useFieldIds } from "@/components/shared/use-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Language } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

// What sending a quotation and sending an invoice have in common.

const LANGUAGES = ["EN", "TA"] as const;

/** English or Tamil: for the message, the buyer's page and the PDF. Goes along as `language`. */
export function LanguageChoice({
  value,
  onChange,
  hint = true,
}: {
  value: Language;
  onChange: (language: Language) => void;
  hint?: boolean;
}) {
  const t = useTranslations("sending");
  const tl = useTranslations("languages");
  const fid = useFieldIds();
  return (
    <fieldset className="grid gap-1.5">
      <input type="hidden" name="language" value={value} />
      <legend className="mb-1.5 text-sm font-medium">{t("language")}</legend>
      <div className="grid grid-cols-2 gap-2">
        {LANGUAGES.map((option) => (
          <Label
            key={option}
            className="flex h-11 cursor-pointer items-center justify-center rounded-lg border bg-card font-medium transition-colors has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name={fid("language")}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {tl(option)}
          </Label>
        ))}
      </div>
      {hint && <p className="text-sm text-muted-foreground">{t("languageHint")}</p>}
    </fieldset>
  );
}

/** The message as it will go out, one per language: it can be changed, and set back. */
export function useMessage() {
  const [edited, setEdited] = useState<Partial<Record<Language, string>>>({});
  return { edited, setEdited };
}

export function MessageField({
  language,
  original,
  link,
  edited,
  setEdited,
}: { language: Language; original: string; link: string } & ReturnType<typeof useMessage>) {
  const t = useTranslations("sending");
  const fid = useFieldIds();
  const message = edited[language] ?? original;
  return (
    <FormField id={fid("message")} label={t("message")} hint={t("messageHint")}>
      <Textarea
        id={fid("message")}
        name="message"
        value={message}
        onChange={(event) => setEdited((now) => ({ ...now, [language]: event.target.value }))}
        rows={8}
        maxLength={1500}
        lang={language === "TA" ? "ta" : "en"}
        aria-describedby={`${fid("message")}-hint`}
        className="wrap-anywhere"
      />
      {!message.includes(link) && (
        <p role="alert" className="flex gap-2 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
          {t("messageNoLink")}
        </p>
      )}
      {message !== original && (
        <Button
          type="button"
          variant="ghost"
          className="-ml-2 justify-self-start px-2"
          onClick={() => setEdited((now) => ({ ...now, [language]: undefined }))}
        >
          {t("messageReset")}
        </Button>
      )}
    </FormField>
  );
}

export function NoMobile({ customer }: { customer: { id: string; name: string } }) {
  const t = useTranslations("sending");
  return (
    <div className="grid justify-items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
      <p>{t("noMobile", { name: customer.name })}</p>
      <Link href={`/customers/${customer.id}/edit`} className={cn(buttonVariants({ variant: "outline" }), "bg-white")}>
        <UserPen aria-hidden />
        {t("addMobile")}
      </Link>
    </div>
  );
}

export function OpenWhatsApp() {
  const t = useTranslations("sending");
  return (
    <>
      <Button type="submit" size="lg" className="bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600/40">
        <MessageCircle aria-hidden />
        {t("openWhatsApp")}
      </Button>
      <p className="text-center text-sm text-muted-foreground">{t("openWhatsAppHint")}</p>
    </>
  );
}

/**
 * For a form that opens a new tab, which goes on to WhatsApp or the PDF once everything is saved. This
 * screen then shows the new status; coming back to it refreshes it too (RefreshOnReturn). A double tap
 * opens one tab.
 */
export function useNewTabForm(onDone: () => void) {
  const t = useTranslations("connection");
  const router = useRouter();
  const opened = useRef(false);
  return (event: React.FormEvent) => {
    if (opened.current) {
      event.preventDefault();
      return;
    }
    if (!navigator.onLine) {
      // The new tab would only say the same, and the changed text would be gone with the panel.
      event.preventDefault();
      toast.error(t("button.offline"));
      return;
    }
    opened.current = true;
    window.setTimeout(() => {
      opened.current = false;
      onDone();
      // Once soon, and once more for a slow connection.
      for (const delay of [800, 5000]) window.setTimeout(() => router.refresh(), delay);
    }, 400);
  };
}

/** `action` switches the buyer's link off. */
export function LinkOffButton({ action }: { action: () => Promise<FormState> }) {
  const t = useTranslations("sending");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("linkOff")}
      triggerIcon={<Link2Off aria-hidden />}
      triggerVariant="ghost"
      title={t("linkOffTitle")}
      description={t("linkOffText")}
      confirmLabel={t("linkOff")}
      cancelLabel={tc("cancel")}
      destructive
      onConfirm={async () => {
        const result = await action();
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}
