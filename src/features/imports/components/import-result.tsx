import Link from "next/link";
import { notFound } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import type { FormState } from "@/lib/forms";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";
import { importPath, type ImportModule } from "../module";
import { getImport } from "../queries";
import { loadProblemRows } from "../upload-store";
import { CountBadges } from "./count-badges";
import { ProblemsDownload } from "./import-wizard";
import { UndoImportButton } from "./undo-import-button";

/** What one import did, with "Download problem rows" and "Undo". */
export async function ImportResult({
  module: importModule,
  params,
  undoAction,
  listIcon,
}: {
  module: ImportModule;
  params: Promise<{ id: string }>;
  undoAction: (id: string) => Promise<FormState>;
  listIcon: React.ReactNode;
}) {
  const { user, db } = await getAppContext();
  if (!can(user.role, importModule.permission)) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations();
  const { type } = importModule;
  const basePath = importPath(importModule);

  const batch = await getImport(db, type, id);
  if (!batch) notFound();
  const [problems, kept] = await Promise.all([
    loadProblemRows(batch.id, user.companyId),
    batch.undoneAt ? importModule.countKept(db, batch.id) : 0,
  ]);
  const problemCount = batch.totalRows - batch.createdRows - batch.updatedRows - batch.skippedRows;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {t("imports.resultTitle")}
            {batch.undoneAt && <StatusBadge tone="grey">{t("imports.pastUndone")}</StatusBadge>}
          </span>
        }
        description={t("imports.resultFile", {
          file: batch.fileName,
          name: batch.createdBy?.name ?? t("common.system"),
          date: formatDay(batch.createdAt),
        })}
        back={{ href: basePath, label: t(`imports.${type}.title`) }}
      />
      <div className="grid grid-cols-1 gap-5">
        <section className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <CountBadges
            counts={[
              { key: "add", tone: "green", text: t(`imports.${type}.resultAdded`, { count: batch.createdRows }), count: batch.createdRows },
              { key: "fill", tone: "blue", text: t(`imports.${type}.resultFilled`, { count: batch.updatedRows }), count: batch.updatedRows },
              { key: "skip", tone: "grey", text: t("imports.resultSkipped", { count: batch.skippedRows }), count: batch.skippedRows },
              { key: "problem", tone: "red", text: t("imports.resultProblems", { count: problemCount }), count: problemCount },
            ]}
          />

          {batch.undoneAt && (
            <p className="text-sm">
              {t("imports.undoneOn", { date: formatDay(batch.undoneAt) })}{" "}
              {kept > 0 && t(`imports.${type}.undoKept`, { count: kept })}
            </p>
          )}

          {problemCount > 0 && (
            <div className="grid grid-cols-1 gap-2">
              <p className="text-sm text-muted-foreground">
                {problems ? t("imports.problemsText") : t("imports.problemsExpired")}
              </p>
              {problems && (
                <div>
                  <ProblemsDownload id={batch.id} />
                </div>
              )}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link href={importModule.listPath} className={buttonVariants()}>
            {listIcon}
            {t(`imports.${type}.goToList`)}
          </Link>
          <Link href={basePath} className={buttonVariants({ variant: "outline" })}>
            <FileSpreadsheet aria-hidden />
            {t("imports.importAnother")}
          </Link>
          {!batch.undoneAt && <UndoImportButton type={type} id={batch.id} action={undoAction} />}
        </div>
      </div>
    </div>
  );
}
