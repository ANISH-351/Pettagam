import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import type { ChequeStatus, PaymentStatus } from "@/generated/prisma/enums";

const TONES: Record<ChequeStatus | "CANCELLED", StatusTone> = {
  RECEIVED: "amber",
  DEPOSITED: "amber",
  CLEARED: "green",
  BOUNCED: "red",
  CANCELLED: "grey",
};

/** Where a cheque stands; with a cancelled receipt it is cancelled too. */
export function ChequeBadge({ status, payment }: { status: ChequeStatus; payment: PaymentStatus }) {
  const t = useTranslations("cheques");
  const state = payment === "CANCELLED" ? "CANCELLED" : status;
  return <StatusBadge tone={TONES[state]}>{t(`states.${state}`)}</StatusBadge>;
}
