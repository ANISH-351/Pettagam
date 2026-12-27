import { getTranslations } from "next-intl/server";
import { DateText } from "@/components/shared/text-formats";
import type { PaymentDetail } from "@/features/payments/queries";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { stepOptions } from "../step-options";
import { noticeUntil } from "../steps";
import { ChequeBadge } from "./cheque-badge";
import { ChequeNote } from "./cheque-note";
import { StepButtons, TakeBack } from "./step-buttons";

/** The cheque on its receipt: where it stands, and what comes next (plans/10-cheques.md, default 20). */
export async function ChequeBox({
  payment,
  cheque,
  today,
  canManage,
  children,
}: {
  payment: PaymentDetail;
  cheque: NonNullable<PaymentDetail["cheque"]>;
  today: Date;
  canManage: boolean;
  /** More buttons. */
  children?: React.ReactNode;
}) {
  const t = await getTranslations("cheques");
  const cancelled = payment.status === "CANCELLED";
  const bounced = cheque.status === "BOUNCED";
  const notice = bounced && cheque.bouncedOn ? noticeUntil(cheque.bouncedOn) : null;
  return (
    <section className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">{t("cheque")}</h2>
        <ChequeBadge status={cheque.status} payment={payment.status} />
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">
        <Fact label={t("number")}>
          <span className="tabular-nums">{cheque.chequeNumber}</span>
        </Fact>
        <Fact label={t("chequeDate")}>
          <DateText value={cheque.chequeDate} />
        </Fact>
        <Fact label={t("bank")} wide>
          {cheque.bankName}
        </Fact>
      </dl>
      {!cancelled && (
        <div className="grid gap-1 text-sm">
          <ChequeNote cheque={cheque} today={today} />
          {!bounced && cheque.bouncedOn && (
            <p className="wrap-anywhere text-muted-foreground">
              {t("bouncedEarlier", { date: formatDate(cheque.bouncedOn), reason: cheque.bounceReason ?? "" })}
            </p>
          )}
          {notice && notice >= today && <p className="text-muted-foreground">{t("noticeUntil", { date: formatDate(notice) })}</p>}
          {payment.status === "PENDING" && payment.allocations.length > 0 && <p className="text-muted-foreground">{t("stillCounts")}</p>}
        </div>
      )}
      {canManage && !cancelled && (
        <div className="flex flex-wrap gap-2 empty:hidden *:grow sm:*:grow-0">
          <StepButtons
            id={payment.id}
            status={cheque.status}
            number={cheque.chequeNumber}
            label={`${formatMoney(payment.amount)} · ${payment.customer.name}`}
            options={stepOptions({ ...cheque, receivedOn: payment.paymentDate }, today)}
          />
          {children}
          {cheque.status !== "RECEIVED" && <TakeBack id={payment.id} status={cheque.status} />}
        </div>
      )}
    </section>
  );
}

function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}
