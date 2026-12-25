import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import type { QuotationState } from "../status";

const TONES: Record<QuotationState, StatusTone> = {
  DRAFT: "grey",
  SENT: "amber",
  EXPIRED: "grey",
  WON: "green",
  LOST: "red",
};

export function QuoteBadge({ state }: { state: QuotationState }) {
  const t = useTranslations("quotations.states");
  return <StatusBadge tone={TONES[state]}>{t(state)}</StatusBadge>;
}
