"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import { deleteEnquiryAction, restoreEnquiryAction } from "../actions";

/** Owner only: hides the enquiry after asking. */
export function DeleteEnquiryButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("enquiries");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("delete")}
      triggerIcon={<Trash2 aria-hidden />}
      triggerVariant="ghost"
      triggerClassName="text-destructive hover:bg-red-50 hover:text-destructive"
      title={t("deleteTitle", { name })}
      description={t("deleteText")}
      confirmLabel={t("delete")}
      cancelLabel={tc("cancel")}
      destructive
      onConfirm={async () => {
        const result = await deleteEnquiryAction(id);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}

/** Owner only. Restoring can't hurt, so it doesn't ask. */
export function RestoreEnquiryButton({ id }: { id: string }) {
  const t = useTranslations("enquiries");
  const [pending, call] = useServerCall();
  return (
    <Button
      type="button"
      variant="outline"
      className="bg-white"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        call(async () => {
          const result = await restoreEnquiryAction(id);
          if (result.status === "success") toast.success(result.message);
          else toast.error(result.message);
        })
      }
    >
      <RotateCcw aria-hidden />
      {t("restore")}
    </Button>
  );
}
