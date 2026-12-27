"use client";

import { useCallback, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { troubleOf } from "./trouble";

/**
 * useTransition for a button that calls the server without a form. Without an answer the screen stays as it is
 * and a message says why. `quiet` is for a look-up while typing: the form works without it.
 */
export function useServerCall({ quiet = false } = {}): [pending: boolean, call: (work: () => Promise<unknown>) => void] {
  const t = useTranslations("connection");
  const [pending, startTransition] = useTransition();
  const call = useCallback(
    (work: () => Promise<unknown>) =>
      startTransition(async () => {
        try {
          await work();
        } catch (error) {
          const trouble = troubleOf(error);
          if (!quiet) toast.error(t(`button.${trouble}`));
        }
      }),
    [quiet, t],
  );
  return [pending, call];
}
