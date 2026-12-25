"use client";

import { Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { ImportType } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";

export function UndoImportButton({
  type,
  id,
  action,
}: {
  type: ImportType;
  id: string;
  action: (id: string) => Promise<FormState>;
}) {
  const t = useTranslations("imports");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("undo")}
      triggerIcon={<Undo2 aria-hidden />}
      title={t("undoTitle")}
      description={t(`${type}.undoText`)}
      confirmLabel={t("undo")}
      cancelLabel={tc("cancel")}
      destructive
      onConfirm={async () => {
        const result = await action(id);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}
