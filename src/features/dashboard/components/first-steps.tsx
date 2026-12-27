"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck, Circle } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFormAction } from "@/components/shared/use-form";
import { IDLE } from "@/lib/forms";
import { hideSetupAction } from "../actions";
import type { Setup } from "../setup";

/** What to do first in a new company: four steps that get their ticks by themselves. */
export function FirstSteps({ setup }: { setup: Setup }) {
  const t = useTranslations("home.setup");
  const { state, formAction, pending } = useFormAction(hideSetupAction, IDLE);
  const done = setup.filter((step) => step.done).length;
  return (
    <section className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-primary/30 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">{t("text", { done, all: setup.length })}</p>
        </div>
        <form action={formAction}>
          <SubmitButton variant="ghost" className="-mt-2 -mr-2 px-2" pending={pending}>
            {t("hide")}
          </SubmitButton>
        </form>
      </div>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <ol className="grid gap-1">
        {setup.map(({ step, href, done }) => (
          <li key={step}>
            <Link href={href} className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
              {done ? <CircleCheck className="size-6 shrink-0 text-emerald-700" aria-hidden /> : <Circle className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {t(`steps.${step}`)}
                  {done && <span className="sr-only"> ({t("done")})</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{t(`texts.${step}`)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
