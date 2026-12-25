"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";

type UploadState = FormState<{ token: string }>;

/** Step 2: pick the file. The server reads it and answers with a token for the next step. */
export function UploadForm({
  action,
  basePath,
  maxBytes,
  maxRows,
}: {
  action: (previous: UploadState, formData: FormData) => Promise<UploadState>;
  basePath: string;
  maxBytes: number;
  maxRows: number;
}) {
  const t = useTranslations("imports");
  const router = useRouter();
  const fid = useFieldIds();
  const input = useRef<HTMLInputElement>(null);
  const initial: UploadState = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(action, initial, {
    onSuccess: (next) => next.data && router.push(`${basePath}?file=${next.data.token}&step=match`),
  });
  const error = state.status === "error" ? state.message : undefined;
  const hint = t("fileHint", { max: maxRows });

  return (
    <form
      ref={formRef}
      key={formKey}
      action={formAction}
      className="grid gap-4"
      noValidate
      onSubmit={(event) => {
        // Checked here too, so a big file isn't sent over a slow connection for nothing.
        const file = input.current?.files?.[0];
        const problem = !file ? t("errors.noFile") : file.size > maxBytes ? t("errors.tooBig") : null;
        if (problem) {
          event.preventDefault();
          toast.error(problem);
          input.current?.focus();
        }
      }}
    >
      <FormBanner message={error} />
      <FormField id={fid("file")} label={t("fileLabel")} hint={hint}>
        <Input
          ref={input}
          id={fid("file")}
          name="file"
          type="file"
          accept=".xlsx,.xls,.csv"
          aria-invalid={!!error}
          aria-describedby={describedBy(fid("file"), hint)}
          className="h-12 py-1.5 file:mr-3 file:h-8 file:rounded-md file:bg-secondary file:px-3 file:text-secondary-foreground"
        />
      </FormField>
      <div>
        <SubmitButton pending={pending} pendingLabel={t("uploading")} className="w-full sm:w-auto">
          <FileUp aria-hidden />
          {t("upload")}
        </SubmitButton>
      </div>
    </form>
  );
}
