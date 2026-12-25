import Link from "next/link";
import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FormBanner, FormSection } from "@/components/shared/form-field";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import type { FormState } from "@/lib/forms";
import { can } from "@/lib/permissions";
import { getAppContext, type AppContext } from "@/server/auth/current-user";
import { columnLetter } from "../match-columns";
import { columnText, importPath, type ImportModule } from "../module";
import { pastImports } from "../queries";
import { MAX_FILE_BYTES, MAX_IMPORT_ROWS } from "../read-file";
import { summarize, type CheckedRow } from "../rows";
import { loadUpload, type Upload } from "../upload-store";
import { CountBadges } from "./count-badges";
import { MatchForm, type FileColumn } from "./match-form";
import { PastImports } from "./past-imports";
import { RowList } from "./row-list";
import { RunImportForm } from "./run-import-form";
import { UploadForm } from "./upload-form";

type FormAction<D> = (previous: FormState<D>, formData: FormData) => Promise<FormState<D>>;

export type ImportActions = {
  upload: FormAction<{ token: string }>;
  saveMatches: FormAction<{ token: string }>;
  run: FormAction<{ id: string }>;
  undo: (id: string) => Promise<FormState>;
};

type Props = {
  module: ImportModule;
  actions: ImportActions;
  /** Where the template is downloaded. */
  templateHref: string;
  /** More under "Get the template", say "Download my items". */
  moreTemplates?: React.ReactNode;
};

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/** The import screen: upload, then ?file=…&step=match, then ?file=…&step=check. */
export async function ImportWizard({
  searchParams,
  ...props
}: Props & { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getAppContext();
  const { module: importModule } = props;
  if (!can(ctx.user.role, importModule.permission)) return <NoAccess />;

  const params = await searchParams;
  const token = one(params.file);
  const upload = token ? await loadUpload(token, importModule.type, ctx.user) : null;

  return (
    <div className="mx-auto max-w-3xl">
      {!upload ? (
        <UploadStep {...props} ctx={ctx} expired={token !== ""} />
      ) : one(params.step) === "check" && upload.matches.name !== null ? (
        <CheckStep {...props} ctx={ctx} token={token} upload={upload} all={one(params.all) === "1"} />
      ) : (
        <MatchStep {...props} token={token} upload={upload} />
      )}
    </div>
  );
}

async function UploadStep({
  module: importModule,
  actions,
  templateHref,
  moreTemplates,
  ctx,
  expired,
}: Props & { ctx: AppContext; expired: boolean }) {
  const t = await getTranslations();
  const { type } = importModule;
  const basePath = importPath(importModule);
  const batches = await pastImports(ctx.db, type);
  return (
    <>
      <PageHeader
        title={t(`imports.${type}.title`)}
        description={t(`imports.${type}.description`)}
        back={{ href: importModule.listPath, label: t(importModule.listTitle) }}
      />
      <div className="grid grid-cols-1 gap-5">
        <FormBanner message={expired ? t("imports.errors.expired") : undefined} />
        <FormSection title={t("imports.templateTitle")} description={t("imports.templateText")}>
          <div>
            {/* A plain link: this is a download, not a screen. */}
            <a href={templateHref} download className={buttonVariants({ variant: "outline" })}>
              <Download aria-hidden />
              {t("imports.downloadTemplate")}
            </a>
          </div>
          {moreTemplates}
        </FormSection>
        <FormSection title={t("imports.uploadTitle")}>
          <UploadForm action={actions.upload} basePath={basePath} maxBytes={MAX_FILE_BYTES} maxRows={MAX_IMPORT_ROWS} />
        </FormSection>
        <PastImports type={type} batches={batches} basePath={basePath} undoAction={actions.undo} />
      </div>
    </>
  );
}

/** "B · Mobile No." and the first three different values of each column. */
function fileColumns(upload: Upload): FileColumn[] {
  return upload.headers.map((header, i) => {
    const samples = new Set<string>();
    for (const { cells } of upload.rows.slice(0, 200)) {
      const value = (cells[i] ?? "").replace(/\s+/g, " ").trim();
      if (value) samples.add(value.length > 40 ? `${value.slice(0, 40)}…` : value);
      if (samples.size === 3) break;
    }
    return { label: header ? `${columnLetter(i)} · ${header}` : columnLetter(i), samples: [...samples] };
  });
}

async function MatchStep({ module: importModule, actions, token, upload }: Props & { token: string; upload: Upload }) {
  const t = await getTranslations();
  const { type } = importModule;
  const basePath = importPath(importModule);
  return (
    <>
      <PageHeader
        title={t("imports.matchTitle")}
        description={
          <>
            {t("imports.fileInfo", { file: upload.fileName, rows: upload.rows.length })}
            <br />
            {upload.headerRow > 1 && `${t("imports.headerRow", { row: upload.headerRow })} `}
            {t("imports.matchText")}
          </>
        }
        back={{ href: basePath, label: t(`imports.${type}.title`) }}
      />
      <MatchForm
        key={token}
        type={type}
        action={actions.saveMatches}
        basePath={basePath}
        token={token}
        fields={importModule.fields.map((field) => ({
          key: field.key,
          label: columnText(t, type, "columns", field.key),
          required: !!field.required,
        }))}
        columns={fileColumns(upload)}
        saved={upload.matches}
        updateExisting={upload.updateExisting}
        defaults={(importModule.defaults ?? []).map(({ key, label, options }) => ({
          key,
          label: label(t),
          options: options(t),
          saved: upload.defaults[key] ?? "",
        }))}
      />
    </>
  );
}

async function CheckStep({
  module: importModule,
  actions,
  ctx,
  token,
  upload,
  all,
}: Props & { ctx: AppContext; token: string; upload: Upload; all: boolean }) {
  const t = await getTranslations();
  const { type } = importModule;
  const basePath = importPath(importModule);
  const checked = await importModule.check(ctx, upload, t);
  const summary = summarize(checked);
  const total = summary.add + summary.fill;
  const alsoAdds = importModule.alsoAdds?.(checked, t);

  const plain = (rows: CheckedRow[]) => rows.map(({ row, name, messages }) => ({ row, name, messages }));
  const problems = plain(checked.filter((row) => row.status === "problem"));
  const changed = plain(checked.filter((row) => row.status === "fill"));
  const warnings = plain(checked.filter((row) => (row.status === "add" || row.status === "skip") && row.messages.length > 0));
  const list = { all, allHref: `${basePath}?file=${token}&step=check&all=1` };

  return (
    <>
      <PageHeader
        title={t("imports.checkTitle")}
        description={t("imports.fileInfo", { file: upload.fileName, rows: upload.rows.length })}
        back={{ href: `${basePath}?file=${token}&step=match`, label: t("imports.changeMatches") }}
      />
      <div className="grid grid-cols-1 gap-5">
        <section className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <CountBadges
            counts={[
              { key: "add", tone: "green", text: t(`imports.${type}.summaryAdd`, { count: summary.add }), count: summary.add },
              { key: "fill", tone: "blue", text: t(`imports.${type}.summaryFill`, { count: summary.fill }), count: summary.fill },
              { key: "skip", tone: "grey", text: t("imports.summarySkip", { count: summary.skip }), count: summary.skip },
              { key: "problem", tone: "red", text: t("imports.summaryProblems", { count: summary.problem }), count: summary.problem },
            ]}
          />
          {alsoAdds && <p className="font-medium tabular-nums">{alsoAdds}</p>}
          {total > 0 ? (
            <RunImportForm key={token} type={type} action={actions.run} basePath={basePath} token={token} count={total} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("imports.nothingToImport")}</p>
          )}
        </section>

        {problems.length > 0 && (
          <section className="rounded-xl bg-card ring-1 ring-foreground/10">
            <div className="grid grid-cols-1 gap-3 border-b px-4 py-3 sm:px-5">
              <div>
                <h2 className="font-semibold">{t("imports.problemsTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t("imports.problemsText")}</p>
              </div>
              <div>
                <ProblemsDownload id={token} />
              </div>
            </div>
            <RowList rows={problems} {...list} />
          </section>
        )}

        {changed.length > 0 && (
          <section className="rounded-xl bg-card ring-1 ring-foreground/10">
            <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t(`imports.${type}.fillTitle`)}</h2>
            <RowList rows={changed} {...list} />
          </section>
        )}

        {warnings.length > 0 && (
          <section className="rounded-xl bg-card ring-1 ring-foreground/10">
            <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("imports.warningsTitle")}</h2>
            <RowList rows={warnings} {...list} />
          </section>
        )}

        <div>
          <Link href={basePath} className={buttonVariants({ variant: "ghost" })}>
            {t("imports.otherFile")}
          </Link>
        </div>
      </div>
    </>
  );
}

/** "Download problem rows", of an upload (its token) or of an import that is done (its id). */
export async function ProblemsDownload({ id }: { id: string }) {
  const t = await getTranslations("imports");
  return (
    <a
      href={`/api/imports/${id}/problems`}
      download
      className={buttonVariants({ variant: "outline", className: "h-auto min-h-11 max-w-full py-2 whitespace-normal" })}
    >
      <Download aria-hidden />
      {t("downloadProblems")}
    </a>
  );
}
