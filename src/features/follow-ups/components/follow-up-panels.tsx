"use client";

import { useSearchParams } from "next/navigation";
import { CalendarPlus, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel } from "@/components/shared/bottom-panel";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { FollowUpForm } from "./follow-up-form";

type FormProps = React.ComponentProps<typeof FollowUpForm>;

/** Opens the add panel of the same screen (which needs an <AddFollowUpPanel>). */
export function AddFollowUpButton({
  variant,
  className,
}: Pick<React.ComponentProps<typeof Button>, "variant" | "className">) {
  const t = useTranslations("followUps");
  const { show } = useUrlPanel("add");
  return (
    <Button type="button" variant={variant} className={className} onClick={show}>
      <CalendarPlus aria-hidden />
      {t("add")}
    </Button>
  );
}

/** Add, at `?add=1`; with `&note=askPayment` the text is there already (from a payment reminder). With a `subject` it is for that customer or enquiry; without, there is a search box. */
export function AddFollowUpPanel(props: Pick<FormProps, "subject" | "me" | "people" | "today" | "canAddEnquiry">) {
  const t = useTranslations("followUps");
  const { open, close } = useUrlPanel("add");
  const askPayment = useSearchParams().get("note") === "askPayment";
  return (
    <BottomPanel open={open} onClose={close} title={t("addTitle")} startTyping={!props.subject}>
      <FollowUpForm {...props} saved={askPayment ? { note: t("noteWords.askPayment") } : undefined} onDone={close} />
    </BottomPanel>
  );
}

export function ChangeFollowUpButton() {
  const tc = useTranslations("common");
  const { show } = useUrlPanel("edit");
  return (
    <Button type="button" variant="outline" onClick={show}>
      <Pencil aria-hidden />
      {tc("edit")}
    </Button>
  );
}

/** Change the day, the text or the person, at `?edit=1`. */
export function ChangeFollowUpPanel(props: Omit<FormProps, "onDone" | "canAddEnquiry">) {
  const t = useTranslations("followUps");
  const { open, close } = useUrlPanel("edit");
  return (
    <BottomPanel open={open} onClose={close} title={t("changeTitle")}>
      <FollowUpForm {...props} canAddEnquiry={false} onDone={close} />
    </BottomPanel>
  );
}
