import "server-only";
import { randomUUID } from "node:crypto";
import { getTranslations } from "next-intl/server";
import { chunks, type ImportModule } from "@/features/imports/module";
import { addOldBills, cancelImportedBills } from "@/features/invoices/import-dues";
import { D, formatMoney, toDec } from "@/lib/money";
import { logActivities, type ActivityEntry, type Changes } from "@/server/activity-log";
import { checkCustomerUpload, type CustomerRow } from "./import-check";
import { CUSTOMER_IMPORT_FIELDS, IMPORT_EXAMPLES } from "./import-fields";
import { FILL_FIELDS, type FillField } from "./import-rows";

/** The customer import: what happens in the steps of features/imports/steps.ts. */
export const CUSTOMER_IMPORT: ImportModule<CustomerRow> = {
  type: "CUSTOMERS",
  permission: "customers.import",
  listPath: "/customers",
  listTitle: "customers.title",
  fields: CUSTOMER_IMPORT_FIELDS,
  examples: IMPORT_EXAMPLES,
  check: checkCustomerUpload,

  alsoAdds(rows, t) {
    const dues = rows.flatMap((row) => row.due ?? []);
    if (dues.length === 0) return null;
    const amount = formatMoney(dues.reduce((sum, due) => sum.plus(toDec(due.amount)), new D(0)));
    return t("imports.CUSTOMERS.oldDuesTotal", { count: dues.length, amount });
  },

  async save(tx, rows, { batchId, companyId, userId }) {
    const owner = { companyId, userId };
    const meta = { importBatchId: batchId };
    const activity: ActivityEntry[] = [];
    const tagRows: { companyId: string; customerId: string; name: string }[] = [];

    // One spelling per tag: the one already used in this company, else the first in the file.
    const spelling = new Map<string, string>();
    const canonical = (tag: string) => {
      const key = tag.toLocaleLowerCase("en-IN");
      if (!spelling.has(key)) spelling.set(key, tag);
      return spelling.get(key)!;
    };
    for (const tag of await tx.customerTag.findMany({ distinct: ["name"], select: { name: true } })) canonical(tag.name);

    const added = rows.flatMap((row) => {
      if (row.status !== "add" || !row.data) return [];
      const { tags, creditLimit, ...customer } = row.data;
      const columns = {
        ...customer,
        id: randomUUID(),
        creditLimit: creditLimit?.toFixed(2) ?? null,
        companyId,
        createdById: userId,
        importBatchId: batchId,
      };
      return [{ columns, tags }];
    });
    for (const part of chunks(added)) {
      await tx.customer.createMany({ data: part.map(({ columns }) => columns) });
    }
    for (const { columns, tags } of added) {
      const { id, name } = columns;
      tagRows.push(...tags.map((tag) => ({ companyId, customerId: id, name: canonical(tag) })));
      activity.push({ ...owner, entityType: "customer", entityId: id, entityLabel: name, action: "import_create", meta });
    }

    for (const { fill } of rows) {
      if (!fill || (Object.keys(fill.values).length === 0 && fill.tags.length === 0)) continue;
      const { creditLimit, ...values } = fill.values;
      const data = { ...values, ...(creditLimit ? { creditLimit: creditLimit.toFixed(2) } : {}) };
      if (Object.keys(data).length > 0) await tx.customer.updateMany({ where: { id: fill.customerId }, data });
      const tags = fill.tags.map(canonical);
      tagRows.push(...tags.map((name) => ({ companyId, customerId: fill.customerId, name })));
      const changes: Changes = Object.fromEntries(Object.entries(data).map(([field, value]) => [field, [null, value ?? null]]));
      // The undo reads `changes` and `addedTags` to take back exactly this.
      activity.push({
        ...owner,
        entityType: "customer",
        entityId: fill.customerId,
        entityLabel: fill.name,
        action: "import_fill",
        changes: tags.length > 0 ? { ...changes, tags: [null, tags.join(", ")] } : changes,
        meta: { ...meta, addedTags: tags },
      });
    }

    // skipDuplicates: the database sees "Café" and "Cafe" as the same tag.
    for (const part of chunks(tagRows)) await tx.customerTag.createMany({ data: part, skipDuplicates: true });
    await logActivities(tx, activity);

    // What they still have to pay from before the app; new customers in the sequence of `added`.
    const newIds = added.map(({ columns }) => columns.id);
    const dues = rows.flatMap((row) => {
      const customerId = row.status === "add" && row.data ? newIds.shift() : row.fill?.customerId;
      return customerId && row.due ? [{ customerId, ...row.due }] : [];
    });
    await addOldBills(tx, { batchId, companyId, userId }, dues);
  },

  async undo(tx, { batchId, importedAt, companyId, userId }) {
    const owner = { companyId, userId };
    const meta = { importBatchId: batchId };
    const activity: ActivityEntry[] = [];
    await cancelImportedBills(tx, { batchId, companyId, userId }, (await getTranslations("imports.CUSTOMERS"))("undoneBill"));

    const unused = await tx.customer.findMany({
      where: {
        importBatchId: batchId,
        deletedAt: null,
        itemRates: { none: {} },
        enquiries: { none: {} },
        followUps: { none: {} },
        quotations: { none: {} },
        orders: { none: {} },
        // Only the bills of this import, which are cancelled now.
        invoices: { none: { OR: [{ importBatchId: null }, { importBatchId: { not: batchId } }, { status: "ISSUED" }] } },
        payments: { none: {} },
        cheques: { none: {} },
        publicLinks: { none: {} },
      },
      select: { id: true, name: true },
    });
    const now = new Date();
    for (const part of chunks(unused)) {
      await tx.customer.updateMany({ where: { id: { in: part.map(({ id }) => id) } }, data: { deletedAt: now } });
    }
    for (const { id, name } of unused) {
      activity.push({ ...owner, entityType: "customer", entityId: id, entityLabel: name, action: "undo_import", meta });
    }

    const fills = (
      await tx.activityLog.findMany({
        where: { entityType: "customer", action: "import_fill", createdAt: { gte: importedAt } },
        select: { entityId: true, changes: true, meta: true },
      })
    ).filter((entry) => (entry.meta as { importBatchId?: string } | null)?.importBatchId === batchId);
    for (const entry of fills) {
      const customer = await tx.customer.findUnique({ where: { id: entry.entityId } });
      if (!customer) continue;
      const filled = (entry.changes ?? {}) as Changes;
      const changes: Changes = {};
      for (const field of FILL_FIELDS) {
        const value = filled[field]?.[1];
        if (value !== undefined && value !== null && sameValue(field, customer[field], value)) changes[field] = [value, null];
      }
      if (Object.keys(changes).length > 0) {
        await tx.customer.updateMany({
          where: { id: customer.id },
          data: Object.fromEntries(Object.keys(changes).map((field) => [field, null])),
        });
      }
      const addedTags = (entry.meta as { addedTags?: string[] }).addedTags ?? [];
      if (addedTags.length > 0) {
        const removed = await tx.customerTag.deleteMany({ where: { customerId: customer.id, name: { in: addedTags } } });
        if (removed.count > 0) changes.tags = [addedTags.join(", "), null];
      }
      activity.push({
        ...owner,
        entityType: "customer",
        entityId: customer.id,
        entityLabel: customer.name,
        action: "undo_import",
        changes,
        meta,
      });
    }
    await logActivities(tx, activity);
  },

  countKept: (db, batchId) => db.customer.count({ where: { importBatchId: batchId, deletedAt: null } }),
};

/** Is the field still what the import put there? (Amounts are compared as numbers: 200000 = 200000.00.) */
function sameValue(field: FillField, current: unknown, imported: string | number | boolean): boolean {
  if (current === null || current === undefined) return false;
  if (field === "creditLimit") return Number(current) === Number(imported);
  return String(current) === String(imported);
}
