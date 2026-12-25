import { Building2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ContactIcons } from "@/components/shared/contact-buttons";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { contactOf } from "../contact";
import { enquiryHref, type EnquiryListView } from "../list-url";
import type { EnquiryListRow } from "../queries";
import { EnquiryAge, EnquiryStatusBadge } from "./enquiry-status";

/** Cards on phones, a table from 768 px. On a customer's own page (`ofCustomer`) their name isn't repeated. */
export async function EnquiryList({
  rows,
  view,
  ofCustomer = false,
}: {
  rows: EnquiryListRow[];
  view?: EnquiryListView;
  ofCustomer?: boolean;
}) {
  const t = await getTranslations("enquiries");

  const badges = (row: EnquiryListRow) => (
    <>
      {row.deletedAt && <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>}
      {!contactOf(row).phone && <StatusBadge tone="amber">{t("noPhone")}</StatusBadge>}
    </>
  );
  const customer = (row: EnquiryListRow) =>
    row.customer && !ofCustomer && row.customer.name !== row.name ? (
      <span className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
        <Building2 className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{row.customer.name}</span>
      </span>
    ) : null;
  const contact = (row: EnquiryListRow) => (
    <ContactIcons
      contact={contactOf(row)}
      callLabel={t("callName", { name: row.name })}
      whatsappLabel={t("whatsappName", { name: row.name })}
    />
  );
  const status = (row: EnquiryListRow) => (
    <>
      <EnquiryStatusBadge status={row.status} />
      <EnquiryAge status={row.status} createdAt={row.createdAt} className="text-sm" />
    </>
  );

  return (
    <DataTable
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => enquiryHref(row.id, view)}
      caption={t("title")}
      columns={[
        {
          key: "name",
          header: t("name"),
          className: "whitespace-normal",
          cell: (row) => (
            <span className="grid gap-1">
              <span className="inline-flex flex-wrap items-center gap-2">
                {row.name}
                {badges(row)}
              </span>
              {customer(row)}
            </span>
          ),
        },
        {
          key: "requirement",
          header: t("requirement"),
          className: "max-w-72 whitespace-normal",
          cell: (row) => <span className="line-clamp-2 break-words text-muted-foreground">{row.requirement}</span>,
        },
        { key: "source", header: t("source"), cell: (row) => t(`sources.${row.source}`) },
        {
          key: "status",
          header: t("status"),
          cell: (row) => <span className="grid justify-items-start gap-1">{status(row)}</span>,
        },
        { key: "assignedTo", header: t("assignedTo"), className: "whitespace-normal", cell: (row) => row.assignedTo?.name },
        {
          key: "contact",
          header: <span className="sr-only">{t("contact")}</span>,
          className: "w-28 py-1 text-right",
          cell: (row) => <span className="inline-flex">{contact(row)}</span>,
        },
      ]}
      card={(row) => (
        <div className="grid grid-cols-1 gap-1">
          <p className="font-medium break-words">{row.name}</p>
          {customer(row)}
          {row.requirement && (
            <p className="line-clamp-2 text-sm break-words text-muted-foreground">{row.requirement}</p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">{status(row)}</p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            {t(`sources.${row.source}`)}
            {badges(row)}
          </p>
        </div>
      )}
      cardAside={contact}
    />
  );
}
