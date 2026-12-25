import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ImportType } from "@/generated/prisma/enums";
import type { ScopedDb } from "@/server/tenant";

const batchSelect = {
  id: true,
  fileName: true,
  totalRows: true,
  createdRows: true,
  updatedRows: true,
  skippedRows: true,
  undoneAt: true,
  createdAt: true,
  createdBy: { select: { name: true } },
} satisfies Prisma.ImportBatchSelect;

export type ImportBatchRow = Prisma.ImportBatchGetPayload<{ select: typeof batchSelect }>;

export async function pastImports(db: ScopedDb, type: ImportType, take = 10): Promise<ImportBatchRow[]> {
  return db.importBatch.findMany({ where: { type }, select: batchSelect, orderBy: { createdAt: "desc" }, take });
}

export async function getImport(db: ScopedDb, type: ImportType, id: string): Promise<ImportBatchRow | null> {
  return db.importBatch.findFirst({ where: { id, type }, select: batchSelect });
}
