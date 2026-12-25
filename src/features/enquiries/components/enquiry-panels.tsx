"use client";

import { MessageSquarePlus, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel } from "@/components/shared/bottom-panel";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { EnquiryForm } from "./enquiry-form";

type FormProps = React.ComponentProps<typeof EnquiryForm>;

/** Opens the quick-add panel of the same screen (which needs an <AddEnquiryPanel>). */
export function AddEnquiryButton({ variant, className }: Pick<React.ComponentProps<typeof Button>, "variant" | "className">) {
  const t = useTranslations("enquiries");
  const { show } = useUrlPanel("add");
  return (
    <Button type="button" variant={variant} className={className} onClick={show}>
      <MessageSquarePlus aria-hidden />
      {t("add")}
    </Button>
  );
}

/** Quick add, at `?add=1`. */
export function AddEnquiryPanel(props: Pick<FormProps, "saved" | "forCustomer" | "canRestore">) {
  const t = useTranslations("enquiries");
  const { open, close } = useUrlPanel("add");
  return (
    <BottomPanel open={open} onClose={close} title={t("add")} startTyping>
      <EnquiryForm {...props} onDone={close} />
    </BottomPanel>
  );
}

export function EditEnquiryButton() {
  const tc = useTranslations("common");
  const { show } = useUrlPanel("edit");
  return (
    <Button type="button" variant="outline" onClick={show}>
      <Pencil aria-hidden />
      {tc("edit")}
    </Button>
  );
}

/** The same form with what is saved, at `?edit=1`. */
export function EditEnquiryPanel(props: Omit<FormProps, "onDone" | "forCustomer">) {
  const t = useTranslations("enquiries");
  const { open, close } = useUrlPanel("edit");
  return (
    <BottomPanel open={open} onClose={close} title={t("editTitle")}>
      <EnquiryForm {...props} onDone={close} />
    </BottomPanel>
  );
}
