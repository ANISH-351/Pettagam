import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { chequeHref, type ChequeListView } from "../list-url";
import type { ChequeRow } from "../queries";
import { stepOptions } from "../step-options";
import { inHand } from "../steps";
import { ChequeBadge } from "./cheque-badge";
import { ChequeNote } from "./cheque-note";
import { StepButtons } from "./step-buttons";

/** More bills than this are counted, not listed. */
const BILLS_SHOWN = 3;

/** Cards on phones, a table from 768 px, each with the button for the next step (default 18). */
export async function ChequeList({ rows, view, today }: { rows: ChequeRow[]; view: ChequeListView; today: Date }) {
  const [t, tp] = await Promise.all([getTranslations("cheques"), getTranslations("payments")]);
  const gone = (row: ChequeRow) => row.payment.status === "CANCELLED";

  const customer = (row: ChequeRow) => (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {row.customer.name}
      {row.customer.deletedAt && <StatusBadge tone="grey">{tp("deletedBadge")}</StatusBadge>}
    </span>
  );
  const amount = (row: ChequeRow) => (
    <MoneyText
      value={row.amount}
      className={cn("font-medium", (gone(row) || row.status === "BOUNCED") && "text-muted-foreground line-through")}
    />
  );
  const bills = (row: ChequeRow) => {
    if (gone(row) || row.status === "BOUNCED") return null;
    const numbers = row.payment.allocations.map(({ invoice }) => invoice.number);
    if (numbers.length > BILLS_SHOWN) return tp("billCount", { count: numbers.length });
    if (numbers.length > 0) {
      return numbers.map((number, index) => (
        <span key={number}>
          {index > 0 && ", "}
          <span className="whitespace-nowrap">{number}</span>
        </span>
      ));
    }
    return row.payment.order ? tp("advanceForOrder", { number: row.payment.order.number }) : tp("advance");
  };
  // Where all are the same, the chip says it already.
  const badge = (row: ChequeRow) => view.show === "all" && <ChequeBadge status={row.status} payment={row.payment.status} />;
  const note = (row: ChequeRow) => !gone(row) && <ChequeNote cheque={row} today={today} />;
  const buttons = (row: ChequeRow, className?: string) => {
    // One that is too old can still be noted as deposited in time, on its receipt.
    if (gone(row) || row.customer.deletedAt || (row.status === "RECEIVED" && inHand(row.chequeDate, today) === "tooOld")) return null;
    const options = stepOptions({ ...row, receivedOn: row.payment.paymentDate }, today);
    return options.length === 0 ? null : (
      <StepButtons
        inList
        id={row.paymentId}
        status={row.status}
        number={row.chequeNumber}
        label={`${formatMoney(row.amount)} · ${row.customer.name}`}
        options={options}
        className={className}
      />
    );
  };

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => chequeHref(row.paymentId, view)}
      caption={t("title")}
      columns={[
        { key: "customer", header: t("customer"), className: "whitespace-normal", cell: customer },
        {
          key: "cheque",
          header: t("cheque"),
          className: "whitespace-normal",
          cell: (row) => (
            <span className="grid justify-items-start gap-0.5 lg:min-w-28">
              <span className="tabular-nums">{row.chequeNumber}</span>
              <span className="text-sm wrap-anywhere text-muted-foreground">{row.bankName}</span>
              {badge(row)}
            </span>
          ),
        },
        {
          key: "date",
          header: t("date"),
          className: "whitespace-normal",
          cell: (row) => (
            <span className="grid max-w-64 gap-0.5 lg:min-w-60">
              <DateText value={row.chequeDate} />
              <span className="text-sm empty:hidden">{note(row)}</span>
            </span>
          ),
        },
        {
          key: "bills",
          header: t("usedFor"),
          className: "whitespace-normal",
          cell: (row) => <span className="text-sm text-muted-foreground">{bills(row)}</span>,
        },
        { key: "amount", header: t("amount"), className: "text-right", cell: amount },
        {
          key: "actions",
          header: <span className="sr-only">{t("actions")}</span>,
          className: "text-right whitespace-normal",
          cell: (row) => <span className="inline-flex flex-wrap justify-end gap-2">{buttons(row)}</span>,
        },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-medium">{customer(row)}</p>
            <span className="shrink-0">{amount(row)}</span>
          </div>
          <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground tabular-nums">
            <span className="text-foreground">{row.chequeNumber}</span>
            <span className="wrap-anywhere">{row.bankName}</span>
            <DateText value={row.chequeDate} />
          </p>
          <p className="text-sm empty:hidden">{note(row)}</p>
          {bills(row) && <p className="text-sm wrap-anywhere text-muted-foreground">{bills(row)}</p>}
          {badge(row)}
        </div>
      )}
      cardFooter={(row) => {
        const shown = buttons(row, "flex-1");
        return shown && <span className="flex w-full flex-wrap gap-2 px-2 pt-1 pb-1">{shown}</span>;
      }}
    />
  );
}
