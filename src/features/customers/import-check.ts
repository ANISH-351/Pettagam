import "server-only";
import type { Translator } from "@/features/imports/module";
import type { CheckedRow } from "@/features/imports/rows";
import type { Upload } from "@/features/imports/upload-store";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb } from "@/server/tenant";
import { todayIST, toISODate } from "@/lib/dates";
import { decodeError, type ErrorKey } from "@/lib/validation";
import { checkRows, FILL_FIELDS, type CheckedCustomer, type ExistingCustomer, type RowMessage } from "./import-rows";
import type { ImportFieldKey } from "./import-fields";
import { customerDefaults } from "./queries";

/** A checked row with its messages in the user's language. */
export type CustomerRow = CheckedRow & Pick<CheckedCustomer, "data" | "fill" | "due">;

/** Customers that aren't deleted, as the row check wants them. A deleted customer doesn't block a row. */
async function existingCustomers(db: ScopedDb): Promise<ExistingCustomer[]> {
  const customers = await db.customer.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      tags: { select: { name: true } },
      phone: true,
      contactPerson: true,
      whatsappPhone: true,
      email: true,
      gstin: true,
      address: true,
      city: true,
      pincode: true,
      stateCode: true,
      creditLimit: true,
      creditDays: true,
      notes: true,
      invoices: {
        where: { kind: "OPENING_BALANCE", status: "ISSUED" },
        select: { number: true, invoiceDate: true, grandTotal: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return customers.map((customer) => ({
    ...(Object.fromEntries(
      FILL_FIELDS.map((field) => [field, customer[field] === null ? null : String(customer[field])]),
    ) as Record<(typeof FILL_FIELDS)[number], string | null>),
    id: customer.id,
    name: customer.name,
    tags: customer.tags.map((tag) => tag.name),
    oldBills: customer.invoices.map((bill) => ({
      number: bill.number,
      date: toISODate(bill.invoiceDate),
      amount: bill.grandTotal.toFixed(2),
    })),
  }));
}

/** Checks every row of an upload against the form rules, the rest of the file and the saved customers. */
export async function checkCustomerUpload({ db, user }: AppContext, upload: Upload, t: Translator): Promise<CustomerRow[]> {
  const [existing, defaults] = await Promise.all([existingCustomers(db), customerDefaults(db, user.companyId)]);
  const rows = checkRows(upload.rows, upload.matches as Record<ImportFieldKey, number | null>, {
    existing,
    updateExisting: upload.updateExisting,
    today: todayIST(),
    defaultStateCode: defaults.stateCode,
    noteLine: (kind, numbers) =>
      t(kind === "landline" ? "imports.CUSTOMERS.noteLandline" : "imports.CUSTOMERS.noteOtherNumbers", { numbers }),
  });
  return rows.map((row) => ({ ...row, messages: row.messages.map((message) => rowMessageText(t, message)) }));
}

/** One message about a row, in the user's language. */
function rowMessageText(t: Translator, message: RowMessage): string {
  switch (message.kind) {
    case "field": {
      const { key, params } = decodeError(message.error);
      const problem = t(`errors.${key as ErrorKey}`, params);
      return t("imports.problem", { field: t(`imports.CUSTOMERS.columns.${message.field}`), problem });
    }
    case "unknownState":
      return t("imports.problem", {
        field: t("imports.CUSTOMERS.columns.state"),
        problem: t("imports.CUSTOMERS.unknownState", { value: message.value }),
      });
    default: {
      const { kind, ...values } = message;
      return t(`imports.CUSTOMERS.${kind}`, values);
    }
  }
}
