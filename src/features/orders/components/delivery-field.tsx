"use client";

import { useTranslations } from "next-intl";
import { DayChoice } from "@/components/shared/day-choice";
import { addDays, parseISODate, toISODate } from "@/lib/dates";
import { MAX_DELIVERY_DAYS } from "../schemas";

const QUICK_DAYS = [7, 14, 30] as const;

/** In 1 week · in 2 weeks · in 1 month · another day. A new order starts with nothing chosen. */
export function DeliveryField({
  today,
  ...props
}: { /** "YYYY-MM-DD", India time. */ today: string } & Pick<
  React.ComponentProps<typeof DayChoice>,
  "id" | "name" | "defaultValue" | "error" | "min" | "onChoose"
>) {
  const t = useTranslations("orders");
  const date = parseISODate(today)!;
  return (
    <DayChoice
      {...props}
      label={t("deliveryDate")}
      quick={QUICK_DAYS.map((days) => ({ value: toISODate(addDays(date, days)), label: t(`quickDays.${days}`) }))}
      otherLabel={t("otherDay")}
      max={toISODate(addDays(date, MAX_DELIVERY_DAYS))}
    />
  );
}
