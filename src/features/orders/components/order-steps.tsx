import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { OrderStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { isStep, ORDER_STEPS } from "../status";

/** Where an order is on its way: five bars, with their names from 640 px, and in words on phones. */
export function OrderSteps({ status }: { status: OrderStatus }) {
  const t = useTranslations("orders");
  const at = isStep(status) ? ORDER_STEPS.indexOf(status) : -1;
  return (
    <div className="grid gap-2">
      <p className="font-semibold sm:sr-only">
        {t(`states.${status}`)}{" "}
        <span className="text-sm font-normal text-muted-foreground">{t("stepOf", { step: at + 1, steps: ORDER_STEPS.length })}</span>
      </p>
      <ol className="grid grid-cols-5 gap-1.5" aria-label={t("stepsLabel")}>
        {ORDER_STEPS.map((step, index) => (
          <li key={step} aria-current={index === at ? "step" : undefined} className="grid content-start gap-1.5">
            <span className={cn("h-2 rounded-full", index <= at ? "bg-primary" : "bg-muted-foreground/20")} />
            <span
              className={cn(
                "sr-only items-center gap-1 text-sm sm:not-sr-only sm:flex",
                index === at ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {index < at && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
              {t(`states.${step}`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
