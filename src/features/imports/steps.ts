import "server-only";
import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { FormState } from "@/lib/forms";
import { logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { findHeaderRow, matchColumns, type ColumnMatches } from "./match-columns";
import { columnText, type ImportModule } from "./module";
import { problemRows } from "./problem-rows";
import { MAX_FILE_BYTES, MAX_IMPORT_ROWS, readSheet } from "./read-file";
import { summarize, type CheckedRow } from "./rows";
import {
  claimUpload,
  loadUpload,
  releaseUpload,
  removeUpload,
  saveProblemRows,
  saveUpload,
  updateUpload,
} from "./upload-store";

// The steps of every import. Each module's import-actions.ts wraps them in its own Server Actions,
// so the module (and with it the permission) is never something the browser sends.

/** An import of 5,000 rows writes for a while; the usual limit of 5 seconds is too short. */
const LONG_TRANSACTION = { maxWait: 10_000, timeout: 120_000 };

const errorState = <D>(message: string, fieldErrors?: Record<string, string>): FormState<D> => ({
  status: "error",
  message,
  fieldErrors,
});

// ── 1. Upload ──

export async function uploadFile(module: ImportModule, formData: FormData): Promise<FormState<{ token: string }>> {
  const te = await getTranslations("errors");
  const t = await getTranslations("imports.errors");
  const ctx = await getActionContext(module.permission);
  if (!ctx) return errorState(te("noPermission"));
  const { user } = ctx;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return errorState(t("noFile"));
  if (file.size > MAX_FILE_BYTES) return errorState(t("tooBig"));

  const result = readSheet(new Uint8Array(await file.arrayBuffer()), file.name);
  if (!result.ok) return errorState(t(result.problem));

  const headerIndex = findHeaderRow(result.rows, module.fields);
  const header = result.rows[headerIndex];
  const rows = result.rows.slice(headerIndex + 1);
  if (rows.length === 0) return errorState(t("empty"));
  if (rows.length > MAX_IMPORT_ROWS) return errorState(t("tooManyRows", { max: MAX_IMPORT_ROWS }));

  // As many headings as the widest row, so a column without a heading can still be picked.
  const width = Math.max(header.cells.length, ...rows.map((row) => row.cells.length));
  const headers = Array.from({ length: width }, (_, i) => (header.cells[i] ?? "").replace(/\s+/g, " ").trim());

  const token = await saveUpload({
    companyId: user.companyId,
    userId: user.id,
    type: module.type,
    fileName: file.name.slice(0, 150),
    headerRow: header.row,
    headers,
    rows,
    matches: matchColumns(headers, module.fields),
    updateExisting: false,
    defaults: {},
  });
  return { status: "success", data: { token } };
}

// ── 2. Which column has what ──

export async function saveMatches(module: ImportModule, formData: FormData): Promise<FormState<{ token: string }>> {
  const te = await getTranslations("errors");
  const t = await getTranslations();
  const ctx = await getActionContext(module.permission);
  if (!ctx) return errorState(te("noPermission"));

  const token = String(formData.get("file") ?? "");
  const upload = await loadUpload(token, module.type, ctx.user);
  if (!upload) return errorState(t("imports.errors.expired"));

  const matches: ColumnMatches = {};
  const fieldErrors: Record<string, string> = {};
  const usedBy = new Map<number, string>();
  for (const { key } of module.fields) {
    const picked = formData.get(key);
    const column = typeof picked === "string" && /^\d{1,2}$/.test(picked) ? Number(picked) : null;
    const known = column !== null && column < upload.headers.length ? column : null;
    matches[key] = known;
    if (known === null) continue;
    const other = usedBy.get(known);
    if (other) {
      fieldErrors[key] = t("imports.errors.columnTwice", { field: columnText(t, module.type, "columns", other) });
    } else usedBy.set(known, key);
  }
  if (matches.name === null) fieldErrors.name = t(`imports.${module.type}.nameNotMatched`);
  if (Object.keys(fieldErrors).length > 0) return errorState(te("formHasErrors"), fieldErrors);

  const defaults = Object.fromEntries(
    (module.defaults ?? []).map(({ key, options }) => {
      const picked = formData.get(`default_${key}`);
      return [key, options(t).find((option) => option.value === picked)?.value ?? ""];
    }),
  );
  await updateUpload(token, { ...upload, matches, defaults, updateExisting: formData.get("updateExisting") === "on" });
  return { status: "success", data: { token } };
}

// ── 3. Import ──

export async function runImport<Row extends CheckedRow>(
  module: ImportModule<Row>,
  formData: FormData,
): Promise<FormState<{ id: string }>> {
  const te = await getTranslations("errors");
  const t = await getTranslations();
  const ctx = await getActionContext(module.permission);
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const token = String(formData.get("file") ?? "");
  const upload = await loadUpload(token, module.type, user);
  // Taking the upload away first means a double tap can't import everything twice.
  if (!upload || !(await claimUpload(token))) return errorState(t("imports.errors.expired"));

  let batchId: string;
  let rows: Row[];
  try {
    rows = await module.check(ctx, upload, t);
    const summary = summarize(rows);
    if (summary.add + summary.fill === 0) {
      await releaseUpload(token);
      return errorState(t("imports.nothingToImport"));
    }

    batchId = await db.$transaction(async (tx) => {
      const batch = await tx.importBatch.create({
        data: {
          companyId: user.companyId,
          type: module.type,
          fileName: upload.fileName,
          totalRows: rows.length,
          createdRows: summary.add,
          updatedRows: summary.fill,
          skippedRows: summary.skip,
          createdById: user.id,
        },
        select: { id: true },
      });
      await module.save(tx, rows, { batchId: batch.id, companyId: user.companyId, userId: user.id });
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "import",
        entityId: batch.id,
        entityLabel: upload.fileName,
        action: "import",
        meta: { type: module.type, ...summary },
      });
      return batch.id;
    }, LONG_TRANSACTION);
  } catch (error) {
    await releaseUpload(token);
    console.error(`Import of ${module.type} failed`, error);
    return errorState(te("generic"));
  }

  // The import is done: only the rows that were left out are kept, for the download button.
  const problems = problemRows(upload, rows);
  if (problems.rows.length > 0) {
    await saveProblemRows(batchId, {
      companyId: user.companyId,
      type: module.type,
      fileName: upload.fileName,
      ...problems,
    }).catch((error: unknown) => console.error("Could not keep the problem rows", error));
  }
  await removeUpload(token);

  // No refresh() here: it would redraw this step without its upload ("expired") for a moment. The form
  // goes to the result page next, and every screen reads its list fresh.
  return { status: "success", message: t("imports.resultTitle"), data: { id: batchId } };
}

// ── 4. Undo ──

/**
 * Takes an import back: the records it added are deleted (the usual hiding: they stay under
 * "Deleted"), and what it filled in or changed goes back, unless someone changed it since.
 * Records that are already used in a document stay.
 */
export async function undoImport(module: ImportModule, batchId: string): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("imports");
  const ctx = await getActionContext(module.permission);
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const batch = await db.importBatch.findFirst({
    where: { id: batchId, type: module.type },
    select: { id: true, fileName: true, createdAt: true },
  });
  if (!batch) return errorState(t("errors.notFound"));

  const done = await db.$transaction(async (tx) => {
    const claimed = await tx.importBatch.updateMany({
      where: { id: batch.id, undoneAt: null },
      data: { undoneAt: new Date() },
    });
    if (claimed.count === 0) return false;
    const owner = { companyId: user.companyId, userId: user.id };
    await module.undo(tx, { ...owner, batchId: batch.id, importedAt: batch.createdAt });
    await logActivity(tx, {
      ...owner,
      entityType: "import",
      entityId: batch.id,
      entityLabel: batch.fileName,
      action: "undo_import",
    });
    return true;
  }, LONG_TRANSACTION);

  refresh();
  return done ? { status: "success", message: t("undone") } : errorState(t("errors.alreadyUndone"));
}
