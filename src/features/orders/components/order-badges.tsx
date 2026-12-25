import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import type { OrderStatus } from "@/generated/prisma/enums";
import { daysLate } from "../status";

const TONES: Record<OrderStatus, StatusTone> = {
  CONFIRMED: "amber",
  IN_PROGRESS: "amber",
  READY: "amber",
  DISPATCHED: "green",
  COMPLETED: "green",
  CANCELLED: "grey",
};

export function OrderBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("orders.states");
  return <StatusBadge tone={TONES[status]}>{t(status)}</StatusBadge>;
}

/** The step an order is at, and what needs attention: late, rates to check. */
export function OrderBadges({
  order,
  ratesToCheck,
  today,
}: {
  order: { status: OrderStatus; deliveryDate: Date | null };
  /** Only for those who see prices. */
  ratesToCheck: boolean;
  today: Date;
}) {
  const t = useTranslations("orders");
  const days = daysLate(order, today);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <OrderBadge status={order.status} />
      {days > 0 && <StatusBadge tone="red">{t("late", { days })}</StatusBadge>}
      {ratesToCheck && order.status !== "CANCELLED" && <StatusBadge tone="amber">{t("ratesToCheck")}</StatusBadge>}
    </span>
  );
}
