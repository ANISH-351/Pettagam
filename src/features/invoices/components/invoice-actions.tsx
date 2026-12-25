"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, CheckCheck, FileDown, MessageCircle, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanelFor } from "@/components/shared/use-url-panel";
import { WordsField } from "@/components/shared/words-field";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  LanguageChoice,
  MessageField,
  NoMobile,
  OpenWhatsApp,
  useMessage,
  useNewTabForm,
} from "@/features/documents/components/send-parts";
import { fillTemplate, type ValuesOf } from "@/features/messages/placeholders";
import { paymentHref } from "@/features/payments/list-url";
import type { Language } from "@/generated/prisma/enums";
import { IDLE } from "@/lib/forms";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { cancelInvoiceAction, markGivenAction } from "../actions";
import { CANCEL_REASON_MAX } from "../schemas";
import type { SendProblem } from "../send";

/** `?send=1` prepares the WhatsApp message, `?send=print` the paper. */
const useSendPanel = () => useUrlPanelFor("send");

export function SendInvoiceButton({ again }: { again: boolean }) {
  const t = useTranslations("invoices");
  const { show } = useSendPanel();
  return (
    <Button
      size={again ? "default" : "lg"}
      variant={again ? "outline" : "default"}
      className={cn("basis-full sm:basis-auto", !again && "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600/40")}
      onClick={() => show("1")}
    >
      <MessageCircle className={cn(again && "text-emerald-700")} aria-hidden />
      {t(again ? "sendAgain" : "send")}
    </Button>
  );
}

export function PrintInvoiceButton() {
  const t = useTranslations("invoices");
  const { show } = useSendPanel();
  return (
    <Button variant="outline" onClick={() => show("print")}>
      <Printer aria-hidden />
      {t("printOrPdf")}
    </Button>
  );
}

/** Handed over some other way. */
export function MarkGivenButton({ id, stamp }: { id: string; stamp: string }) {
  const t = useTranslations("invoices");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("markGiven")}
      triggerIcon={<CheckCheck aria-hidden />}
      title={t("markGivenTitle")}
      description={t("givenIsFinal")}
      confirmLabel={t("markGiven")}
      cancelLabel={tc("cancel")}
      onConfirm={async () => {
        const result = await markGivenAction({ id, stamp });
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}

export type SendPanelProps = {
  id: string;
  /** The invoice as it is on the screen. */
  stamp: string;
  number: string;
  /** The buyer has it already. */
  given: boolean;
  customer: { id: string; name: string };
  /** Where the message goes; null when the customer has no mobile. */
  phone: string | null;
  language: Language;
  texts: Record<Language, string>;
  links: Record<Language, string>;
  values: Omit<ValuesOf<"INVOICE_SEND">, "link">;
  /** How many copies are printed for goods or services. */
  copies: number;
  /** Why the last try didn't work. */
  problem: SendProblem | null;
};

export function InvoicePanels(props: SendPanelProps) {
  const t = useTranslations("invoices");
  const ts = useTranslations("sending");
  const { id: mode, close } = useSendPanel();
  return (
    <>
      <BottomPanel
        open={mode === "1"}
        onClose={close}
        title={t("sendTitle", { number: props.number })}
        description={
          props.phone ? ts("sendTo", { name: props.customer.name, phone: formatPhone(props.phone) }) : props.customer.name
        }
      >
        <SendForm {...props} onDone={close} />
      </BottomPanel>
      <BottomPanel
        open={mode === "print"}
        onClose={close}
        title={t("printTitle", { number: props.number })}
        description={props.customer.name}
      >
        <PrintForm {...props} onDone={close} />
      </BottomPanel>
    </>
  );
}

type FormProps = SendPanelProps & { onDone: () => void };

function FinalNote({ given }: { given: boolean }) {
  const t = useTranslations("invoices");
  return given ? null : <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">{t("givenIsFinal")}</p>;
}

function SendForm({ id, stamp, given, customer, phone, language: first, texts, links, values, problem, onDone }: FormProps) {
  const t = useTranslations("invoices");
  const [language, setLanguage] = useState(first);
  const { edited, setEdited } = useMessage();
  const openTab = useNewTabForm(onDone);
  const original = fillTemplate("INVOICE_SEND", texts[language], { ...values, link: links[language] });
  return (
    <form method="post" action={`/api/invoices/${id}/send`} target="_blank" className={PANEL_FORM} onSubmit={openTab}>
      <input type="hidden" name="stamp" value={stamp} />
      <PanelBody>
        <FormBanner message={problem ? t(`problems.${problem}`) : undefined} />
        {phone ? (
          <>
            <LanguageChoice value={language} onChange={setLanguage} />
            <MessageField language={language} original={original} link={links[language]} edited={edited} setEdited={setEdited} />
            <FinalNote given={given} />
          </>
        ) : (
          <NoMobile customer={customer} />
        )}
      </PanelBody>
      {phone && (
        <PanelFooter>
          <OpenWhatsApp />
        </PanelFooter>
      )}
    </form>
  );
}

function PrintForm({ id, stamp, given, language: first, copies, problem, onDone }: FormProps) {
  const t = useTranslations("invoices");
  const [language, setLanguage] = useState(first);
  const openTab = useNewTabForm(onDone);
  return (
    <form method="post" action={`/api/invoices/${id}/pdf`} target="_blank" className={PANEL_FORM} onSubmit={openTab}>
      <input type="hidden" name="stamp" value={stamp} />
      <PanelBody>
        <FormBanner message={problem ? t(`problems.${problem}`) : undefined} />
        <LanguageChoice value={language} onChange={setLanguage} hint={false} />
        <p className="text-sm text-muted-foreground">{t("copiesHint", { copies })}</p>
        <FinalNote given={given} />
      </PanelBody>
      <PanelFooter>
        <Button type="submit" size="lg" name="copies" value="all">
          <Printer aria-hidden />
          {t("printCopies", { copies })}
        </Button>
        <Button type="submit" size="lg" variant="outline" name="copies" value="1">
          <FileDown aria-hidden />
          {t("pdfOne")}
        </Button>
      </PanelFooter>
    </form>
  );
}

const REASONS = ["mistake", "returned", "buyer"] as const;

/** Owner: our own invoice, or an old bill. */
export function CancelInvoiceButton({
  id,
  label,
  isOldBill = false,
  receipt,
  notes,
}: {
  id: string;
  /** "INV-2627-0001 · Sakthi Sports Wear" */
  label: string;
  isOldBill?: boolean;
  /** The receipt with TDS or a discount on this invoice: it has to be cancelled first. */
  receipt: { id: string; number: string } | null;
  /** What it means for its advance, and for a GST return that may be filed. */
  notes: string[];
}) {
  const t = useTranslations("invoices");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" className="text-destructive hover:bg-red-50 hover:text-destructive" onClick={() => setOpen(true)}>
        <Ban aria-hidden />
        {t(isOldBill ? "cancelOld" : "cancel")}
      </Button>
      <BottomPanel open={open} onClose={() => setOpen(false)} title={t(isOldBill ? "cancelOldTitle" : "cancelTitle")} description={label}>
        {receipt ? (
          <PanelBody>
            <p>{t("problems.hasDeduction", { receipt: receipt.number })}</p>
            <Link href={paymentHref(receipt.id)} className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
              {t("receipt", { number: receipt.number })}
            </Link>
          </PanelBody>
        ) : (
          <CancelForm id={id} isOldBill={isOldBill} notes={notes} onDone={() => setOpen(false)} />
        )}
      </BottomPanel>
    </>
  );
}

function CancelForm({ id, isOldBill, notes, onDone }: { id: string; isOldBill: boolean; notes: string[]; onDone: () => void }) {
  const t = useTranslations("invoices");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(cancelInvoiceAction, IDLE, { onSuccess: onDone });
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-sm text-muted-foreground">{t(isOldBill ? "cancelOldText" : "cancelText")}</p>
        {notes.map((note) => (
          <p key={note} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
            {note}
          </p>
        ))}
        <WordsField
          id={fid("reason")}
          name="reason"
          label={t("cancelReason")}
          words={(isOldBill ? (["mistake", "paid"] as const) : REASONS).map((reason) => t(`cancelReasons.${reason}`))}
          defaultValue={state.values?.reason ?? ""}
          error={state.fieldErrors?.reason}
          maxLength={CANCEL_REASON_MAX}
        />
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")} className="bg-destructive text-white hover:bg-destructive/90">
          {t("cancelSave")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
