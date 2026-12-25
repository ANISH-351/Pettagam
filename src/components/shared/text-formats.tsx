import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney, type MoneyValue } from "@/lib/money";
import { formatPhone, telHref } from "@/lib/phone";
import { cn } from "@/lib/utils";

/** ₹1,23,456.00 with tabular digits so amounts line up in lists. */
export function MoneyText({ value, className }: { value: MoneyValue | null | undefined; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatMoney(value)}</span>;
}

/** DD-MM-YYYY for business dates; add `withTime` for timestamps (India time). */
export function DateText({
  value,
  withTime = false,
  className,
}: {
  value: Date;
  withTime?: boolean;
  className?: string;
}) {
  return (
    <time dateTime={value.toISOString()} className={cn("tabular-nums", className)}>
      {withTime ? formatDateTime(value) : formatDate(value)}
    </time>
  );
}

/** A phone number you can tap to call. */
export function PhoneLink({ phone, className }: { phone: string; className?: string }) {
  return (
    <a href={telHref(phone)} className={cn("tabular-nums underline-offset-4 hover:underline", className)}>
      {formatPhone(phone)}
    </a>
  );
}
