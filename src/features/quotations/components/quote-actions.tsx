"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePen, Loader2, Pencil, RotateCcw, ThumbsDown, Trash2, Trophy, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useServerCall } from "@/components/shared/use-server-call";
import { LostFields } from "@/features/enquiries/components/lost-fields";
import { MakeOrder, type MakeOrderProps } from "@/features/orders/components/make-order";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { IDLE, type FormState } from "@/lib/forms";
import {
  deleteQuotationAction,
  discardVersionAction,
  markQuoteLostAction,
  markWonAction,
  reopenQuotationAction,
} from "../actions";
import type { QuotationMove, QuotationState } from "../status";
import { MarkSentButton, SendButton } from "./send-panel";

type Step = { id: string; revision: number };

function show(result: FormState): boolean {
  if (result.status === "success") toast.success(result.message);
  else toast.error(result.message);
  return result.status === "success";
}

/** The next steps a quotation can take from where it is now; the most likely one is filled in. */
export function QuoteActions({
  id,
  revision,
  state,
  moves,
  label,
  order,
}: Step & {
  state: QuotationState;
  moves: readonly QuotationMove[];
  label: string;
  /** For "Make order". */
  order: Pick<MakeOrderProps, "today" | "expiredOn" | "newTotal">;
}) {
  const t = useTranslations("quotations");
  const [pending, call] = useServerCall();
  const [tapped, setTapped] = useState<"WON" | "BACK" | null>(null);
  const [askingWhy, setAskingWhy] = useState(false);
  const step = { id, revision };

  const run = (move: "WON" | "BACK") => {
    setTapped(move);
    call(async () => {
      show(await (move === "WON" ? markWonAction(step) : reopenQuotationAction(step)));
    });
  };
  const busy = (move: "WON" | "BACK") => pending && tapped === move;

  return (
    <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
      {moves.includes("SEND") && <SendButton />}
      {moves.includes("ORDER") && (
        <MakeOrder
          primary={state !== "EXPIRED"}
          quotationId={id}
          revision={revision}
          label={label}
          wins={state !== "WON"}
          {...order}
        />
      )}
      {moves.includes("WON") && (
        <Button variant="outline" disabled={pending} onClick={() => run("WON")}>
          {busy("WON") ? <Loader2 className="animate-spin" aria-hidden /> : <Trophy aria-hidden />}
          {t("won")}
        </Button>
      )}
      {moves.includes("LOST") && (
        <Button variant="outline" disabled={pending} onClick={() => setAskingWhy(true)}>
          <ThumbsDown className="text-red-700" aria-hidden />
          {t("lost")}
        </Button>
      )}
      {moves.includes("SEND") && <MarkSentButton />}
      {moves.includes("EDIT") && (
        <Link href={`/quotes/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
          <Pencil aria-hidden />
          {t("edit")}
        </Link>
      )}
      {moves.includes("REVISE") && (
        <Link
          href={`/quotes/${id}/edit`}
          className={buttonVariants({ variant: state === "EXPIRED" ? "default" : "outline" })}
        >
          <FilePen aria-hidden />
          {t("revise", { version: revision + 1 })}
        </Link>
      )}
      {moves.includes("BACK") && (
        <Button variant="outline" disabled={pending} onClick={() => run("BACK")}>
          {busy("BACK") ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
          {t("openAgain")}
        </Button>
      )}
      {moves.includes("SEND_AGAIN") && <SendButton again primary={false} />}
      {moves.includes("DISCARD") && (
        <ConfirmDialog
          triggerLabel={t("discard", { version: revision })}
          triggerIcon={<Undo2 aria-hidden />}
          triggerVariant="ghost"
          title={t("discardTitle", { version: revision })}
          description={t("discardText", { back: revision - 1 })}
          confirmLabel={t("discard", { version: revision })}
          cancelLabel={<CancelLabel />}
          destructive
          onConfirm={async () => show(await discardVersionAction(step))}
        />
      )}

      <BottomPanel open={askingWhy} onClose={() => setAskingWhy(false)} title={t("lostTitle")} description={label}>
        <LostForm {...step} onDone={() => setAskingWhy(false)} />
      </BottomPanel>
    </div>
  );
}

function CancelLabel() {
  return useTranslations("common")("cancel");
}

function LostForm({ id, revision, onDone }: Step & { onDone: () => void }) {
  const t = useTranslations("enquiries");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(markQuoteLostAction, IDLE, { onSuccess: onDone });
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <PanelBody>
        <LostFields state={state} />
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {t("saveLost")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}

/** A draft that was never sent, for the person who made it and the owner. */
export function DeleteQuoteButton({ id, revision, number, listHref }: Step & { number: string; listHref: string }) {
  const t = useTranslations("quotations");
  const router = useRouter();
  return (
    <ConfirmDialog
      triggerLabel={t("delete")}
      triggerIcon={<Trash2 aria-hidden />}
      triggerVariant="ghost"
      triggerClassName="text-destructive hover:bg-red-50 hover:text-destructive"
      title={t("deleteTitle", { number })}
      description={t("deleteText")}
      confirmLabel={t("delete")}
      cancelLabel={<CancelLabel />}
      destructive
      onConfirm={async () => {
        if (show(await deleteQuotationAction({ id, revision }))) router.replace(listHref);
      }}
    />
  );
}
