"use client";

import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormBanner, FormSection } from "@/components/shared/form-field";
import { useFormAction } from "@/components/shared/use-form";
import { Button } from "@/components/ui/button";
import { IDLE } from "@/lib/forms";
import { removeLogoAction, uploadLogoAction } from "../actions";

const MAX_BYTES = 1024 * 1024;

/** Picking an image uploads it at once (one tap on a phone). */
export function LogoForm({ logoUrl }: { logoUrl: string | null }) {
  const t = useTranslations("settings.company");
  const tc = useTranslations("common");
  const { state, formAction, pending } = useFormAction(uploadLogoAction, IDLE);
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = pending && preview ? preview : logoUrl;

  return (
    <FormSection title={t("logo")} description={t("logoHint")}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-40 items-center justify-center overflow-hidden rounded-lg border bg-muted/40 p-2">
          {shown ? (
            // A small image from our own API; next/image optimisation adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt={t("logo")} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-center text-sm text-muted-foreground">{t("logoNone")}</span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <form action={formAction}>
            <input
              ref={fileInput}
              type="file"
              name="logo"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > MAX_BYTES) {
                  toast.error(t("logoTooBig"));
                  event.target.value = "";
                  return;
                }
                setPreview(URL.createObjectURL(file));
                event.target.form?.requestSubmit();
              }}
            />
            <Button type="button" variant="outline" disabled={pending} onClick={() => fileInput.current?.click()}>
              <ImageUp aria-hidden />
              {pending ? tc("saving") : logoUrl ? t("logoChange") : t("logoUpload")}
            </Button>
          </form>

          {logoUrl && !pending && (
            <ConfirmDialog
              triggerLabel={t("logoRemove")}
              triggerIcon={<Trash2 aria-hidden />}
              triggerVariant="ghost"
              title={t("logoRemoveTitle")}
              description={t("logoRemoveText")}
              confirmLabel={t("logoRemove")}
              cancelLabel={tc("cancel")}
              destructive
              onConfirm={async () => {
                const result = await removeLogoAction();
                if (result.status === "success") toast.success(result.message);
                else toast.error(result.message);
              }}
            />
          )}
        </div>
      </div>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
    </FormSection>
  );
}
