"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import type { ImportType } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";

type RunState = FormState<{ id: string }>;

/** Step 4's button: imports all good rows, then opens the result. */
export function RunImportForm({
  type,
  action,
  basePath,
  token,
  count,
}: {
  type: ImportType;
  action: (previous: RunState, formData: FormData) => Promise<RunState>;
  basePath: string;
  token: string;
  count: number;
}) {
  const t = useTranslations("imports");
  const router = useRouter();
  const initial: RunState = { status: "idle" };
  const { state, formAction, pending } = useFormAction(action, initial, {
    // replace: "Back" from the result must not return to an upload that is gone.
    onSuccess: (next) => next.data && router.replace(`${basePath}/${next.data.id}`),
  });

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="file" value={token} />
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <SubmitButton
        size="lg"
        pending={pending || state.status === "success"}
        pendingLabel={t("importing")}
        className="w-full sm:w-auto sm:justify-self-end"
      >
        {t(`${type}.importButton`, { count })}
      </SubmitButton>
    </form>
  );
}
