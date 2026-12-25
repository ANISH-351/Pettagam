import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { DateText, MoneyText } from "@/components/shared/text-formats";
import { getCustomer } from "@/features/customers/queries";
import { InvoiceBadge } from "@/features/invoices/components/invoice-badge";
import { OldDueButton, OldDuePanel } from "@/features/invoices/components/old-due-form";
import { invoiceHref } from "@/features/invoices/list-url";
import { oldDues } from "@/features/invoices/queries";
import { canChange } from "@/features/invoices/status";
import { todayIST, toISODate } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { getAppContext } from "@/server/auth/current-user";

/** Bills from before the app that a customer still has to pay (plans/08-invoices.md, defaults 24 and 25). */
export default async function OldDuesPage({ params }: PageProps<"/customers/[id]/old-dues">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "invoices.manage")) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations("invoices");
  const [customer, bills] = await Promise.all([getCustomer(db, id), oldDues(db, id)]);
  if (!customer) notFound();
  const today = todayIST();
  const canAdd = customer.deletedAt === null;
  const add = canAdd && <OldDueButton id="new" />;

  return (
    <>
      <PageHeader
        title={t("oldDues")}
        description={t("oldDuesText", { name: customer.name })}
        back={{ href: `/customers/${id}?tab=invoices`, label: customer.name }}
        actions={bills.length > 0 && add}
      />
      {bills.length === 0 ? (
        <EmptyState icon={ReceiptText} title={t("oldDuesEmpty")} text={t("oldDuesEmptyText")} action={add} />
      ) : (
        <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10" aria-label={t("oldDues")}>
          {bills.map((bill) => (
            <li key={bill.id} className="flex items-center gap-1 pr-2">
              <Link
                href={invoiceHref(bill.id)}
                className="flex min-h-16 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
              >
                <span className="grid min-w-0 gap-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium wrap-anywhere">{bill.number}</span>
                    <DateText value={bill.invoiceDate} className="text-sm text-muted-foreground" />
                  </span>
                  <InvoiceBadge invoice={{ ...bill, kind: undefined }} today={today} />
                </span>
                <MoneyText
                  value={bill.status === "CANCELLED" ? bill.grandTotal : bill.balanceDue}
                  className={cn("font-medium", bill.status === "CANCELLED" && "text-muted-foreground line-through")}
                />
              </Link>
              {canAdd && canChange(bill) && <OldDueButton id={bill.id} name={bill.number} />}
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <OldDuePanel
          customer={{ id, name: customer.name }}
          saved={bills.filter(canChange).map((bill) => ({
            id: bill.id,
            stamp: bill.updatedAt.toISOString(),
            invoiceDate: toISODate(bill.invoiceDate),
            amount: bill.grandTotal.toFixed(2),
            number: bill.number,
          }))}
          today={toISODate(today)}
        />
      )}
    </>
  );
}
