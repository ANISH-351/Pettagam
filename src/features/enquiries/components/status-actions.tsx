"use client";

import { useState } from "react";
import { FileCheck2, Loader2, RotateCcw, ThumbsDown, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import type { EnquiryStatus } from "@/generated/prisma/enums";
import { IDLE } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { markLostAction, moveEnquiryAction } from "../actions";
import { movesFrom, type StatusMove } from "../status";
import { LostFields } from "./lost-fields";

/** The next steps an enquiry can take from where it is now. */
export function StatusActions({ id, status, name }: { id: string; status: EnquiryStatus; name: string }) {
  const t = useTranslations("enquiries");
  const [pending, call] = useServerCall();
  const [tapped, setTapped] = useState<StatusMove | null>(null);
  const [askingWhy, setAskingWhy] = useState(false);
  const moves = movesFrom(status);

  const move = (to: Exclude<StatusMove, "LOST">) => {
    setTapped(to);
    call(async () => {
      const result = await moveEnquiryAction({ id, from: status, move: to });
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message);
    });
  };
  const icon = (to: StatusMove, Icon: typeof Trophy, className?: string) =>
    pending && tapped === to ? <Loader2 className="animate-spin" aria-hidden /> : <Icon className={className} aria-hidden />;

  return (
    <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
      {moves.includes("QUOTED") && (
        <Button variant="outline" className="basis-full sm:basis-auto" disabled={pending} onClick={() => move("QUOTED")}>
          {icon("QUOTED", FileCheck2)}
          {t("markQuoted")}
        </Button>
      )}
      {moves.includes("WON") && (
        <Button
          variant={status === "QUOTED" ? "default" : "outline"}
          disabled={pending}
          onClick={() => move("WON")}
        >
          {icon("WON", Trophy, cn(status !== "QUOTED" && "text-emerald-700"))}
          {t("markWon")}
        </Button>
      )}
      {moves.includes("LOST") && (
        <Button variant="outline" disabled={pending} onClick={() => setAskingWhy(true)}>
          <ThumbsDown className="text-red-700" aria-hidden />
          {t("markLost")}
        </Button>
      )}
      {moves.includes("BACK") && (
        <Button
          variant={status === "QUOTED" ? "ghost" : "outline"}
          className="basis-full sm:basis-auto"
          disabled={pending}
          onClick={() => move("BACK")}
        >
          {icon("BACK", RotateCcw)}
          {status === "QUOTED" ? t("backToNew") : t("openAgain")}
        </Button>
      )}

      <BottomPanel open={askingWhy} onClose={() => setAskingWhy(false)} title={t("lostTitle")} description={name}>
        <LostForm id={id} status={status} onDone={() => setAskingWhy(false)} />
      </BottomPanel>
    </div>
  );
}

function LostForm({ id, status, onDone }: { id: string; status: EnquiryStatus; onDone: () => void }) {
  const t = useTranslations("enquiries");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(markLostAction, IDLE, { onSuccess: onDone });

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={status} />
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
