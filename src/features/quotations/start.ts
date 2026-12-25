import "server-only";
import type { LineDraft } from "@/features/documents/components/line-editor";
import {
  docCompany,
  getDocCustomer,
  lastRates,
  searchDocItems,
  toDocItem,
  type DocCustomer,
} from "@/features/documents/queries";
import { itemCategories, usedHsnCodes } from "@/features/items/queries";
import { toISODate, todayIST } from "@/lib/dates";
import { gstRateText } from "@/lib/gst";
import { can } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import type { QuoteStart } from "./components/quotation-form";
import { currentVersion, type QuoteDetail, type QuoteVersion } from "./queries";
import { firstDates, movedToToday } from "./versions";

// What the quotation form starts from, new or saved.

/** The parts of the form that don't depend on the quotation. */
export async function formParts({ db, user }: AppContext) {
  const [company, firstItems, categories, hsnCodes] = await Promise.all([
    docCompany(db, user.companyId),
    searchDocItems(db, "", true),
    itemCategories(db),
    usedHsnCodes(db),
  ]);
  return { company, firstItems, categories, hsnCodes, canRestore: can(user.role, "customers.delete") };
}

type Company = Awaited<ReturnType<typeof docCompany>>;
type FromEnquiry = { id: string; name: string; phone: string | null; customerId: string | null };

export async function newStart(
  { db }: AppContext,
  company: Company,
  from: { customerId?: string; enquiry?: FromEnquiry },
): Promise<QuoteStart> {
  const { enquiry } = from;
  const customerId = enquiry ? enquiry.customerId : from.customerId;
  const customer: DocCustomer | null = customerId ? await getDocCustomer(db, customerId, true) : null;
  const today = todayIST();
  const dates = firstDates(today, company.quoteValidityDays);
  return {
    stamp: toISODate(today),
    enquiryId: enquiry?.id,
    customer,
    added:
      enquiry && !customer
        ? { name: enquiry.name, phone: enquiry.phone ?? "", gstin: "", stateCode: company.stateCode }
        : null,
    values: {
      quoteDate: toISODate(dates.quoteDate),
      validUntil: toISODate(dates.validUntil),
      notes: "",
      terms: company.quotationTerms ?? "",
    },
    lines: [],
    rates: customer ? await lastRates(db, customer.id) : {},
  };
}

const lineDraft = (line: QuoteVersion["items"][number], index: number): LineDraft => ({
  key: `s${index + 1}`,
  itemId: line.itemId,
  item: toDocItem(line.item, true),
  description: line.description ?? "",
  qty: line.qty.toString(),
  rate: line.rate.toFixed(2),
  discountType: line.discountType ?? "PERCENT",
  discountValue: line.discountValue?.toString() ?? "",
  gstRate: gstRateText(line.gstRate),
});

/** A saved draft, or the next version of a sent quotation: the same, dated today. */
export async function savedStart({ db }: AppContext, company: Company, quotation: QuoteDetail): Promise<QuoteStart> {
  const version = currentVersion(quotation);
  const dates =
    quotation.status === "SENT" ? movedToToday(version, todayIST(), company.quoteValidityDays) : version;
  const { id, name, city, phone, gstin, stateCode } = quotation.customer;
  return {
    stamp: quotation.updatedAt.toISOString(),
    id: quotation.id,
    customer: { id, name, city, phone, gstin, stateCode, creditDays: null },
    added: null,
    values: {
      quoteDate: toISODate(dates.quoteDate),
      validUntil: dates.validUntil ? toISODate(dates.validUntil) : "",
      notes: version.notes ?? "",
      terms: version.terms ?? "",
    },
    lines: version.items.map(lineDraft),
    rates: await lastRates(db, id),
  };
}
