import { getTranslations } from "next-intl/server";
import { IMPORT_MODULES } from "@/features/imports/modules";
import { problemRows } from "@/features/imports/problem-rows";
import { isUploadToken, loadProblemRows, loadUpload, type ProblemRows } from "@/features/imports/upload-store";
import { workbookResponse } from "@/features/imports/workbook";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/current-user";
import { createScopedClient } from "@/server/tenant";

// The rows an import leaves out, as Excel: the file's own columns plus "Problem". `id` is an upload
// that is being checked, or an import that is done. People fix the rows and import that file again.
export async function GET(_request: Request, { params }: RouteContext<"/api/imports/[id]/problems">) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.mustChangePassword) return new Response(null, { status: 403 });

  const { id } = await params;
  const isUpload = isUploadToken(id);
  const found = isUpload ? await loadUpload(id, null, user) : await loadProblemRows(id, user.companyId);
  if (!found) return new Response(null, { status: 404 });
  // The file says what kind of import it was; that decides who may have it.
  const importModule = IMPORT_MODULES[found.type];
  if (!can(user.role, importModule.permission)) return new Response(null, { status: 403 });

  const t = await getTranslations();
  let problems: Pick<ProblemRows, "headers" | "rows">;
  if ("matches" in found) {
    const checked = await importModule.check({ user, db: createScopedClient(user.companyId) }, found, t);
    problems = problemRows(found, checked);
  } else {
    problems = found;
  }

  const width = problems.headers.length;
  return workbookResponse("problem-rows.xlsx", [
    {
      name: t(`imports.${importModule.type}.templateSheet`),
      rows: [
        [...problems.headers, t("imports.problemColumn")],
        ...problems.rows.map(({ cells, problem }) => [...Array.from({ length: width }, (_, i) => cells[i] ?? ""), problem]),
      ],
    },
  ]);
}
