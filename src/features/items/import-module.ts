import "server-only";
import { randomUUID } from "node:crypto";
import { chunks, type ImportModule } from "@/features/imports/module";
import { GST_RATES } from "@/lib/gst";
import { UNITS } from "@/lib/units";
import { logActivities, type ActivityEntry, type Changes } from "@/server/activity-log";
import { checkItemUpload, type ItemRow } from "./import-check";
import { ITEM_IMPORT_EXAMPLES, ITEM_IMPORT_FIELDS } from "./import-fields";
import { FILL_FIELDS, type ChangeField } from "./import-rows";
import { itemCategories, UNUSED_ITEM } from "./queries";

const CHANGE_FIELDS: readonly ChangeField[] = ["defaultRate", ...FILL_FIELDS];

/** The item import: what happens in the steps of features/imports/steps.ts. */
export const ITEM_IMPORT: ImportModule<ItemRow> = {
  type: "ITEMS",
  permission: "items.import",
  listPath: "/items",
  listTitle: "items.title",
  fields: ITEM_IMPORT_FIELDS,
  examples: ITEM_IMPORT_EXAMPLES,
  defaults: [
    {
      key: "unit",
      label: (t) => t("imports.ITEMS.defaultUnit"),
      options: (t) => UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) })),
    },
    {
      key: "gstRate",
      label: (t) => t("imports.ITEMS.defaultGstRate"),
      options: (t) => GST_RATES.map((rate) => ({ value: rate, label: t("items.gstOption", { rate }) })),
    },
  ],
  check: checkItemUpload,

  async save(tx, rows, { batchId, companyId, userId }) {
    const owner = { companyId, userId };
    const meta = { importBatchId: batchId };
    const activity: ActivityEntry[] = [];

    // One spelling per category: the one already used, else the first in the file.
    const spelling = new Map<string, string>();
    const canonical = (category: string) => {
      const key = category.toLocaleLowerCase("en-IN");
      if (!spelling.has(key)) spelling.set(key, category);
      return spelling.get(key)!;
    };
    for (const category of await itemCategories(tx)) canonical(category);

    const added = rows.flatMap(({ status, data }) =>
      status === "add" && data
        ? [
            {
              ...data,
              id: randomUUID(),
              defaultRate: data.defaultRate?.toFixed(2) ?? null,
              category: data.category && canonical(data.category),
              companyId,
              importBatchId: batchId,
            },
          ]
        : [],
    );
    for (const part of chunks(added)) await tx.item.createMany({ data: part });
    for (const { id, name } of added) {
      activity.push({ ...owner, entityType: "item", entityId: id, entityLabel: name, action: "import_create", meta });
    }

    for (const { fill } of rows) {
      if (!fill) continue;
      const changes: Changes = { ...fill.changes };
      if (fill.changes.category) changes.category = [null, canonical(fill.changes.category[1])];
      // updateMany doesn't read the row back: a price list of 5,000 items is saved three times faster.
      await tx.item.updateMany({
        where: { id: fill.itemId },
        data: Object.fromEntries(Object.entries(changes).map(([field, [, value]]) => [field, value])),
      });
      // The undo reads `changes` to put exactly this back.
      activity.push({ ...owner, entityType: "item", entityId: fill.itemId, entityLabel: fill.name, action: "import_fill", changes, meta });
    }
    await logActivities(tx, activity);
  },

  async undo(tx, { batchId, importedAt, companyId, userId }) {
    const owner = { companyId, userId };
    const meta = { importBatchId: batchId };
    const activity: ActivityEntry[] = [];

    const unused = await tx.item.findMany({
      where: { importBatchId: batchId, deletedAt: null, ...UNUSED_ITEM },
      select: { id: true, name: true },
    });
    const now = new Date();
    for (const part of chunks(unused)) {
      await tx.item.updateMany({ where: { id: { in: part.map(({ id }) => id) } }, data: { deletedAt: now } });
    }
    for (const { id, name } of unused) {
      activity.push({ ...owner, entityType: "item", entityId: id, entityLabel: name, action: "undo_import", meta });
    }

    const entries = (
      await tx.activityLog.findMany({
        where: { entityType: "item", action: "import_fill", createdAt: { gte: importedAt } },
        select: { entityId: true, changes: true, meta: true },
      })
    ).filter((entry) => (entry.meta as { importBatchId?: string } | null)?.importBatchId === batchId);
    const items = new Map<string, { id: string; name: string } & Record<ChangeField, unknown>>();
    for (const part of chunks(entries)) {
      const found = await tx.item.findMany({
        where: { id: { in: part.map((entry) => entry.entityId) } },
        select: { id: true, name: true, defaultRate: true, hsnCode: true, category: true, description: true },
      });
      for (const item of found) items.set(item.id, item);
    }
    for (const entry of entries) {
      const item = items.get(entry.entityId);
      if (!item) continue;
      const imported = (entry.changes ?? {}) as Changes;
      const back: Changes = {};
      for (const field of CHANGE_FIELDS) {
        const change = imported[field];
        // Only what is still as the import left it: a rate changed since then stays.
        if (change && isSame(field, item[field], change[1])) back[field] = [change[1], change[0]];
      }
      if (Object.keys(back).length === 0) continue;
      await tx.item.updateMany({
        where: { id: item.id },
        data: Object.fromEntries(Object.entries(back).map(([field, [, old]]) => [field, old])),
      });
      activity.push({ ...owner, entityType: "item", entityId: item.id, entityLabel: item.name, action: "undo_import", changes: back, meta });
    }
    await logActivities(tx, activity);
  },

  countKept: (db, batchId) => db.item.count({ where: { importBatchId: batchId, deletedAt: null } }),
};

/** Rates are compared as numbers: 185 = 185.00. */
function isSame(field: ChangeField, current: unknown, imported: string | number | boolean | null): boolean {
  if (current === null || current === undefined || imported === null) return false;
  return field === "defaultRate" ? Number(current) === Number(imported) : String(current) === String(imported);
}
