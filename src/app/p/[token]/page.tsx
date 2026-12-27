import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { MoneyText } from "@/components/shared/text-formats";
import { quotationDocument } from "@/features/documents/document";
import { byCheque } from "@/features/invoices/status";
import { invoiceDocument } from "@/features/invoices/document";
import { publicDocument } from "@/features/public-page/load";
import { HowToPay } from "@/features/public-page/how-to-pay";
import { PublicShell } from "@/features/public-page/public-shell";
import { PublicStatement } from "@/features/public-page/public-statement";
import { languageToLocale } from "@/i18n/config";
import { formatDate, todayIST } from "@/lib/dates";
import { formatMoney, toDec } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = PageProps<"/p/[token]">;
type Found = NonNullable<Awaited<ReturnType<typeof publicDocument>>>;
type Of<K extends Found["kind"]> = Extract<Found, { kind: K }>;

// The link is checked in the database before anything is shown (no instant static shell).
export const instant = false;

const HIDDEN: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** WhatsApp shows this as the preview of the link: the number, but no price. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await publicDocument((await params).token);
  if (!found) return HIDDEN;
  const { link, seller } = found;
  const t = await getTranslations({ locale: languageToLocale(link.language), namespace: "publicPage" });
  const [title, name] =
    found.kind === "quotation"
      ? [t("titleFrom", { number: found.quotation.number, company: seller.name }), found.quotation.customer.name]
      : found.kind === "invoice"
        ? [t("invoiceTitleFrom", { number: found.invoice.number, company: seller.name }), found.invoice.billToName]
        : [t("statementTitleFrom", { company: seller.name }), found.statement.customer.name];
  const description = t("forName", { name });
  return { ...HIDDEN, title: { absolute: title }, description, openGraph: { title, description, siteName: seller.name } };
}

/** What the buyer opens from WhatsApp, without a login (plans/06-quotations.md, defaults 23 to 25). */
export default async function PublicPage({ params }: Props) {
  const { token } = await params;
  const found = await publicDocument(token);
  if (!found) notFound();
  switch (found.kind) {
    case "quotation":
      return <PublicQuotation token={token} found={found} />;
    case "invoice":
      return <PublicInvoice token={token} found={found} />;
    case "statement":
      return (
        <PublicStatement
          token={token}
          locale={languageToLocale(found.link.language)}
          statement={found.statement}
          seller={found.seller}
        />
      );
  }
}

async function PublicQuotation({ token, found }: { token: string; found: Of<"quotation"> }) {
  const { link, quotation, version, seller, replaces } = found;
  const { number, customer } = quotation;
  const locale = languageToLocale(link.language);
  const t = await getTranslations({ locale, namespace: "publicPage" });
  const expired = version.validUntil !== null && version.validUntil < todayIST();
  return (
    <PublicShell
      token={token}
      locale={locale}
      seller={seller}
      doc={quotationDocument(number, version, customer, seller)}
      title={t("title", { number })}
      whatsappText={t("whatsappText", { number })}
      subtitle={
        replaces && (
          <p className="text-sm text-muted-foreground">
            {t("replaces", { version: version.revision, date: formatDate(version.quoteDate), old: replaces.revision })}
          </p>
        )
      }
    >
      {expired && (
        <p className="rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
          {t("expired", { date: formatDate(version.validUntil!) })}
        </p>
      )}
    </PublicShell>
  );
}

/** The paper shows the full total; here also what is paid and what is left (plans/08-invoices.md, default 17). */
async function PublicInvoice({ token, found }: { token: string; found: Of<"invoice"> }) {
  const { link, invoice, seller } = found;
  const { number } = invoice;
  const locale = languageToLocale(link.language);
  const t = await getTranslations({ locale, namespace: "publicPage" });
  const cancelled = invoice.status === "CANCELLED";
  const left = toDec(invoice.balanceDue);
  const paid = toDec(invoice.amountPaid);
  const onCheque = byCheque(invoice);
  const late = invoice.dueDate < todayIST();
  return (
    <PublicShell
      token={token}
      locale={locale}
      seller={seller}
      doc={invoiceDocument(invoice, seller)}
      title={t("invoiceTitle", { number })}
      whatsappText={t("invoiceWhatsappText", { number })}
      after={
        !cancelled && (
          <HowToPay
            seller={seller}
            locale={locale}
            amount={left}
            about={number}
            paidText={t("paidInvoiceText", { amount: formatMoney(left), number })}
          />
        )
      }
    >
      {cancelled ? (
        <p className="rounded-xl bg-red-50 p-4 font-medium text-red-900 ring-1 ring-red-600/20">{t("invoiceCancelled")}</p>
      ) : (
        <section className="grid gap-2 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <dl className="grid gap-1.5">
            <Row label={t("invoiceTotal")}>
              <MoneyText value={invoice.grandTotal} />
            </Row>
            {!paid.isZero() && (
              <Row label={t("invoicePaid")}>
                − <MoneyText value={paid} />
              </Row>
            )}
            <Row label={t("toPay")} strong>
              <MoneyText value={left} />
            </Row>
          </dl>
          <p className={cn("text-sm", late && !left.isZero() ? "text-red-700" : "text-muted-foreground")}>
            {left.isZero() ? t(onCheque.isZero() ? "allPaid" : "chequeWaiting") : t(late ? "wasDue" : "payBy", { date: formatDate(invoice.dueDate) })}
          </p>
          {!left.isZero() && !onCheque.isZero() && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("chequeWaiting")}: {formatMoney(onCheque)}
            </p>
          )}
        </section>
      )}
    </PublicShell>
  );
}

function Row({ label, strong = false, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "border-t pt-2 text-lg font-semibold" : "text-sm")}>
      <dt className={cn(!strong && "text-muted-foreground")}>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
