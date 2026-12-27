"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import { deleteCustomerAction, restoreCustomerAction } from "../actions";

/** Owner only: hides the customer after asking. */
export function DeleteCustomerButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("customers");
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
        const result = await deleteCustomerAction(id);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}

/**
 * Owner only: brings a deleted customer back. Restoring can't hurt, so it doesn't ask.
 * With a `name` (in the duplicate warning) the button says who, and opens them afterwards, or
 * calls `onRestored` instead.
 */
export function RestoreCustomerButton({ id, name, onRestored }: { id: string; name?: string; onRestored?: () => void }) {
  const t = useTranslations("customers");
  const router = useRouter();
  const [pending, call] = useServerCall();
  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto min-h-11 max-w-full bg-white py-2 whitespace-normal"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        call(async () => {
          const result = await restoreCustomerAction(id);
          if (result.status !== "success") {
            toast.error(result.message);
            return;
          }
          toast.success(result.message);
          if (onRestored) onRestored();
          else if (name) router.push(`/customers/${id}`);
        })
      }
    >
      <RotateCcw aria-hidden />
      {name ? t("restoreName", { name }) : t("restore")}
    </Button>
  );
}
