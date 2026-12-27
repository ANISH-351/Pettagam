"use client";

import { useState } from "react";
import { CheckCheck, Loader2, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner } from "@/components/shared/form-field";
import { useServerCall } from "@/components/shared/use-server-call";
import { useUrlPanelFor } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  LanguageChoice,
  MessageField,
  NoMobile,
  OpenWhatsApp,
  useMessage,
  useNewTabForm,
} from "@/features/documents/components/send-parts";
import { fillTemplate, type ValuesOf } from "@/features/messages/placeholders";
import type { Language } from "@/generated/prisma/enums";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { markSentAction } from "../actions";
import type { SendProblem } from "../send";

/** `?send=1` prepares the WhatsApp message, `?send=mark` only marks the quotation as sent. */
const useSendPanel = () => useUrlPanelFor("send");

export type SendPanelProps = {
  id: string;
  number: string;
  revision: number;
  /** Not sent yet: its date can still move, and it can be marked as sent. */
  isDraft: boolean;
  customer: { id: string; name: string };
  /** Where the message goes; null when the customer has no mobile. */
  phone: string | null;
  language: Language;
  texts: Record<Language, string>;
  links: Record<Language, string>;
  /** Everything in a message except the link and the last day. */
  values: Omit<ValuesOf<"QUOTATION_SEND">, "link" | "valid_until">;
  validUntil: string;
  /** A draft from an earlier day: the last day when it is dated today, and whether that has to be. */
  redate: { validUntil: string; must: boolean } | null;
  /** Why the last try didn't work. */
  problem: SendProblem | null;
};

export function SendButton({ again = false, primary = true }: { again?: boolean; primary?: boolean }) {
  const t = useTranslations("quotations");
  const { show } = useSendPanel();
  return (
    <Button
      type="button"
      variant={primary ? "default" : "outline"}
      className={cn(primary && "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600/40")}
      onClick={() => show("1")}
    >
      <MessageCircle className={cn(!primary && "text-emerald-700")} aria-hidden />
      {t(again ? "sendAgain" : "send")}
    </Button>
  );
}

export function MarkSentButton() {
  const t = useTranslations("quotations");
  const { show } = useSendPanel();
  return (
    <Button type="button" variant="outline" onClick={() => show("mark")}>
      <CheckCheck aria-hidden />
      {t("markSent")}
    </Button>
  );
}

export function SendPanel(props: SendPanelProps) {
  const t = useTranslations("quotations");
  const ts = useTranslations("sending");
  const { id: mode, close } = useSendPanel();
  const marking = mode === "mark" && props.isDraft;
  const open = mode === "1" || marking;
  return (
    <BottomPanel
      open={open}
      onClose={close}
      title={marking ? t("markSent") : t("sendTitle", { number: props.number })}
      description={
        !marking && props.phone
          ? ts("sendTo", { name: props.customer.name, phone: formatPhone(props.phone) })
          : props.customer.name
      }
    >
      <SendForm {...props} marking={marking} onDone={close} />
    </BottomPanel>
  );
}

function SendForm({
  id,
  revision,
  isDraft,
  customer,
  phone,
  language: firstLanguage,
  texts,
  links,
  values,
  validUntil,
  redate,
  problem,
  marking,
  onDone,
}: SendPanelProps & { marking: boolean; onDone: () => void }) {
  const t = useTranslations("quotations");
  const [language, setLanguage] = useState(firstLanguage);
  const [today, setToday] = useState(redate !== null);
  const { edited, setEdited } = useMessage();
  const [pending, call] = useServerCall();

  const lastDay = redate && (today || redate.must) ? redate.validUntil : validUntil;
  const original = fillTemplate("QUOTATION_SEND", texts[language], { ...values, link: links[language], valid_until: lastDay });
  const withWhatsApp = !marking && phone !== null;

  /** The last day also moves in a message that was already changed by hand. */
  const chooseToday = (on: boolean) => {
    if (!redate) return;
    const [from, to] = on ? [validUntil, redate.validUntil] : [redate.validUntil, validUntil];
    setToday(on);
    setEdited((now) =>
      Object.fromEntries(Object.entries(now).map(([key, text]) => [key, text.replaceAll(from, to)])),
    );
  };
  const mark = () =>
    call(async () => {
      const result = await markSentAction({ id, revision, language, redate: today });
      if (result.status === "success") {
        toast.success(result.message);
        onDone();
      } else toast.error(result.message);
    });
  const openTab = useNewTabForm(onDone);

  return (
    <form
      method="post"
      action={`/api/quotes/${id}/send`}
      target="_blank"
      className={PANEL_FORM}
      onSubmit={(event) => {
        if (withWhatsApp) openTab(event);
        else event.preventDefault();
      }}
    >
      <input type="hidden" name="revision" value={revision} />
      {today && <input type="hidden" name="redate" value="1" />}
      <PanelBody>
        <FormBanner message={problem ? t(`problems.${problem}`) : undefined} />
        {!marking && !phone && <NoMobile customer={customer} />}

        <LanguageChoice value={language} onChange={setLanguage} />

        {redate?.must && (
          <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">
            {t("redateMust", { date: redate.validUntil })}
          </p>
        )}
        {redate && !redate.must && (
          <Label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 leading-snug font-normal">
            <input
              type="checkbox"
              checked={today}
              onChange={(event) => chooseToday(event.target.checked)}
              className="size-5 shrink-0 accent-primary"
            />
            {t("redateOffer", { date: redate.validUntil })}
          </Label>
        )}

        {withWhatsApp && (
          <MessageField language={language} original={original} link={links[language]} edited={edited} setEdited={setEdited} />
        )}
      </PanelBody>
      <PanelFooter>
        {withWhatsApp ? (
          <OpenWhatsApp />
        ) : isDraft ? (
          <>
            <Button type="button" size="lg" disabled={pending} aria-busy={pending} onClick={mark}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCheck aria-hidden />}
              {t("markSent")}
            </Button>
            <p className="text-center text-sm text-muted-foreground">{t("markSentHint")}</p>
          </>
        ) : null}
      </PanelFooter>
    </form>
  );
}
