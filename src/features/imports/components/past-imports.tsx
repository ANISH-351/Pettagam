import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDay } from "@/lib/dates";
import type { ImportType } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";
import type { ImportBatchRow } from "../queries";
import { UndoImportButton } from "./undo-import-button";

export async function PastImports({
  type,
  batches,
  basePath,
  undoAction,
}: {
  type: ImportType;
  batches: ImportBatchRow[];
  basePath: string;
  undoAction: (id: string) => Promise<FormState>;
}) {
  const t = await getTranslations();
  if (batches.length === 0) return null;
  return (
    <section className="rounded-xl bg-card ring-1 ring-foreground/10">
      <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("imports.pastTitle")}</h2>
      <ul className="divide-y">
        {batches.map((batch) => (
          <li key={batch.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <Link
                href={`${basePath}/${batch.id}`}
                className="inline-flex min-h-11 items-center font-medium break-all underline-offset-4 hover:underline"
              >
                {batch.fileName}
              </Link>
              <p className="text-sm text-muted-foreground">
                {t("imports.pastRow", {
                  date: formatDay(batch.createdAt),
                  name: batch.createdBy?.name ?? t("common.system"),
                })}
              </p>
              <p className="text-sm text-muted-foreground">
                {t(`imports.${type}.pastCounts`, {
                  added: batch.createdRows,
                  filled: batch.updatedRows,
                  skipped: batch.totalRows - batch.createdRows - batch.updatedRows,
                })}
              </p>
            </div>
            {batch.undoneAt ? (
              <StatusBadge tone="grey">{t("imports.pastUndone")}</StatusBadge>
            ) : (
              <UndoImportButton type={type} id={batch.id} action={undoAction} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
