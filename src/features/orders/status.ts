import type { OrderStatus } from "@/generated/prisma/enums";
import { addDays, daysBetween } from "@/lib/dates";

// The rules of an order's life (plans/07-orders.md, Q2 and defaults 9 and 13 to 17), used by the server
// actions and by the screens, so a button never offers what the server would refuse.

/** The way of an order, in this order. "Cancelled" stands beside it. */
export const ORDER_STEPS = ["CONFIRMED", "IN_PROGRESS", "READY", "DISPATCHED", "COMPLETED"] as const satisfies readonly OrderStatus[];
export type OrderStep = (typeof ORDER_STEPS)[number];

/** Still work to do: the goods haven't left. Only these can be changed, late or cancelled. */
export const OPEN_STEPS = ["CONFIRMED", "IN_PROGRESS", "READY"] as const satisfies readonly OrderStep[];

export const isStep = (status: string): status is OrderStep => (ORDER_STEPS as readonly string[]).includes(status);
export const isOpen = (status: OrderStatus): boolean => (OPEN_STEPS as readonly string[]).includes(status);

export function nextStep(status: OrderStatus): OrderStep | null {
  return isStep(status) ? (ORDER_STEPS[ORDER_STEPS.indexOf(status) + 1] ?? null) : null;
}

/** Skipping one, or going back; the next one has its own button. */
export function otherSteps(status: OrderStatus): OrderStep[] {
  if (!isStep(status)) return [];
  const next = nextStep(status);
  return ORDER_STEPS.filter((step) => step !== status && step !== next);
}

export const canMove = (from: OrderStatus, to: string): to is OrderStep => isStep(from) && isStep(to) && from !== to;

/** How many days the goods should have left by now; 0 = not late. On the day itself it isn't late. */
export function daysLate({ status, deliveryDate }: { status: OrderStatus; deliveryDate: Date | null }, today: Date): number {
  return isOpen(status) && deliveryDate ? Math.max(0, daysBetween(deliveryDate, today)) : 0;
}

/** "This week" is the next 7 days, today included (PHASE1_PLAN.md §3, default 12). */
export const lastDayOfWeek = (today: Date): Date => addDays(today, 6);

/** The customer of a saved order stays, unless nothing hangs on it yet (default 9). */
export function customerIsFixed(order: {
  status: OrderStatus;
  quotationId: string | null;
  hasReceipts: boolean;
  billed: boolean;
}): boolean {
  return order.status !== "CONFIRMED" || order.quotationId !== null || order.hasReceipts || order.billed;
}

/** The order a quotation became; a cancelled one doesn't count (default 6). */
export const liveOrder = <O extends { status: OrderStatus }>(orders: readonly O[]): O | null =>
  orders.find((order) => order.status !== "CANCELLED") ?? null;
