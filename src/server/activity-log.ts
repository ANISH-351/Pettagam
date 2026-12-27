import "server-only";
import type { Prisma } from "@/generated/prisma/client";

// Every create, update, delete and status change writes one ActivityLog row, inside the same
// transaction as the change itself: who, when, and field old → new.
// Never pass secrets (password hashes, tokens) in `changes` or `meta`.

export const ENTITY_TYPES = ["company", "user", "customer", "item", "enquiry", "quotation", "order", "payment", "followUp", "messageTemplate", "import", "invoice", "summary"] as const; // grows with each module
export type EntityType = (typeof ENTITY_TYPES)[number];

export type ActivityAction =
  | "create"
  | "update"
  | "delete"
  | "login"
  | "logout"
  | "password_change"
  | "password_reset"
  | "deactivate"
  | "activate"
  | "logo_upload"
  | "logo_remove"
  | "restore"
  | "status" // changes.status = [old, new]
  | "import" // an Excel import ran (entity "import")
  | "import_create" // a record added by an import
  | "import_fill" // a record changed by an import: empty fields filled in, an item's rate replaced
  | "undo_import"
  | "whatsapp" // a document or the daily summary was sent with sendWhatsApp()
  | "version_discard" // the draft of a new version was thrown away
  | "link_off" // the buyer's link was switched off
  | "rates_checked" // the owner looked at the rates of an order the Supervisor wrote
  | "given" // an invoice was printed, saved as PDF or handed over
  | "old_due" // a bill from before the app was added
  | "reminder"
  | "cheque" // a step of a cheque: changes.cheque = [old, new] (features/cheques/history.ts)
  | "cheque_back"; // its last step was taken back

/** { field: [old, new] }, with values made plain (strings, numbers, booleans, null). */
export type Changes = Record<string, [ChangeValue, ChangeValue]>;
export type ChangeValue = string | number | boolean | null;

export type ActivityEntry = {
  companyId: string;
  userId: string | null;
  entityType: EntityType;
  entityId: string;
  entityLabel?: string | null;
  action: ActivityAction;
  changes?: Changes | null;
  meta?: Prisma.InputJsonObject | null;
};

type ActivityWriter = {
  activityLog: {
    create: (args: { data: Prisma.ActivityLogUncheckedCreateInput }) => PromiseLike<unknown>;
  };
};

type ActivityBulkWriter = {
  activityLog: {
    createMany: (args: { data: Prisma.ActivityLogCreateManyInput[] }) => PromiseLike<unknown>;
  };
};

const toRow = (entry: ActivityEntry) => ({
  companyId: entry.companyId,
  userId: entry.userId,
  entityType: entry.entityType,
  entityId: entry.entityId,
  entityLabel: entry.entityLabel?.slice(0, 191) ?? null,
  action: entry.action,
  changes: entry.changes ?? undefined,
  meta: entry.meta ?? undefined,
});

export async function logActivity(db: ActivityWriter, entry: ActivityEntry): Promise<void> {
  await db.activityLog.create({ data: toRow(entry) });
}

/** Many entries at once, for imports: one entry per record, written 500 at a time. */
export async function logActivities(db: ActivityBulkWriter, entries: ActivityEntry[]): Promise<void> {
  for (let i = 0; i < entries.length; i += 500) {
    await db.activityLog.createMany({ data: entries.slice(i, i + 500).map(toRow) });
  }
}

function plain(value: unknown): ChangeValue {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "object" && "toFixed" in value) return String(value); // Decimal
  return JSON.stringify(value);
}

/** The fields that differ between `before` and `after`, or null when nothing changed. */
export function diffFields<T extends object>(
  before: T,
  after: Partial<T>,
  fields: readonly (keyof T & string)[],
): Changes | null {
  const changes: Changes = {};
  for (const field of fields) {
    if (!(field in after)) continue;
    const oldValue = plain(before[field]);
    const newValue = plain(after[field]);
    if (oldValue !== newValue) changes[field] = [oldValue, newValue];
  }
  return Object.keys(changes).length > 0 ? changes : null;
}
