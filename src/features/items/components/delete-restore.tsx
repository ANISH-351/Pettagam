"use client";

import { useTransition } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteItemAction, restoreItemAction } from "../actions";
import { editItemHref } from "../list-url";

/** Owner only: hides the item after asking. */
export function DeleteItemButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("items");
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
        const result = await deleteItemAction(id);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}

/**
 * Owner only: brings a deleted item back. Restoring can't hurt, so it doesn't ask.
 * With a `name` (when adding an item with the same name) the button says which, and opens it afterwards.
 */
export function RestoreItemButton({ id, name }: { id: string; name?: string }) {
  const t = useTranslations("items");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto min-h-11 max-w-full bg-white py-2 whitespace-normal"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await restoreItemAction(id);
          if (result.status !== "success") {
            toast.error(result.message);
            return;
          }
          toast.success(result.message);
          if (name) router.push(editItemHref(id));
        })
      }
    >
      <RotateCcw aria-hidden />
      {name ? t("restoreName", { name }) : t("restore")}
    </Button>
  );
}
