import "server-only";
import type { getTranslations } from "next-intl/server";
import type { ImportType } from "@/generated/prisma/enums";
import type { Permission } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import type { ImportField } from "./match-columns";
import type { CheckedRow } from "./rows";
import type { Upload } from "./upload-store";

export type Translator = Awaited<ReturnType<typeof getTranslations<never>>>;

/** A running import: who does it, and the ImportBatch everything it writes belongs to. */
export type ImportRun = { batchId: string; companyId: string; userId: string };

/** "When a row has no unit, use …": a question on the match step. Nothing picked = "". */
export type ImportDefault = {
  key: string;
  label: (t: Translator) => string;
  options: (t: Translator) => { value: string; label: string }[];
};

/**
 * What is different about importing customers, items …: which columns there are, how rows are checked,
 * and how they are saved and taken back. The steps (steps.ts), screens (components/) and downloads
 * are the same for all. Texts are in messages: `imports.<type>.*`.
 */
export type ImportModule<Row extends CheckedRow = CheckedRow> = {
  type: ImportType;
  permission: Permission;
  /** The list the records are in; the import screens are at `<listPath>/import`. */
  listPath: "/customers" | "/items";
  listTitle: "customers.title" | "items.title";
  /** The columns of the template, in order. */
  fields: readonly ImportField[];
  /** Sample values for the template's "How to fill" sheet. */
  examples: Record<string, string>;
  defaults?: readonly ImportDefault[];
  /** Checks every row; the messages come back in the user's language. */
  check(ctx: AppContext, upload: Upload, t: Translator): Promise<Row[]>;
  /** What else the import adds, with its total, to compare with the file before importing. */
  alsoAdds?(rows: Row[], t: Translator): string | null;
  /** Writes the "add" and "fill" rows, with an activity entry for each. */
  save(tx: ScopedTx, rows: Row[], run: ImportRun): Promise<void>;
  /** Takes back what `save` did, except what is in use or was changed since. */
  undo(tx: ScopedTx, run: ImportRun & { importedAt: Date }): Promise<void>;
  /** After an undo: how many of the added records stayed, because they are in use. */
  countKept(db: ScopedDb, batchId: string): Promise<number>;
};

export const importPath = (module: Pick<ImportModule, "listPath">) => `${module.listPath}/import`;

/** The name of a column, or what to type in it. (messages.test.ts checks that every field has both.) */
export function columnText(t: Translator, type: ImportType, part: "columns" | "howTo", field: string): string {
  return t(`imports.${type}.${part}.${field}` as "imports.CUSTOMERS.columns.name");
}

const CHUNK = 500;

/** Lists of 5,000 rows are written 500 at a time. */
export function chunks<T>(list: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));
}
