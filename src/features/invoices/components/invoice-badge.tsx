import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import { daysOverdue, invoiceState, type InvoiceState } from "../status";

const TONES: Record<InvoiceState, StatusTone> = {
  UNPAID: "amber",
  PART_PAID: "amber",
  OVERDUE: "red",
  PAID: "green",
  CHEQUE: "amber",
  CANCELLED: "grey",
};

/** Paid, or not, or how many days too late; and whether it is a bill from before the app. */
export function InvoiceBadge({
  invoice,
  today,
}: {
  invoice: Parameters<typeof invoiceState>[0] & { kind?: "TAX_INVOICE" | "OPENING_BALANCE" };
  today: Date;
}) {
  const t = useTranslations("invoices");
  const state = invoiceState(invoice, today);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusBadge tone={TONES[state]}>
        {state === "OVERDUE" ? t("overdue", { days: daysOverdue(invoice, today) }) : t(`states.${state}`)}
      </StatusBadge>
      {invoice.kind === "OPENING_BALANCE" && <StatusBadge tone="grey">{t("oldBill")}</StatusBadge>}
    </span>
  );
}
