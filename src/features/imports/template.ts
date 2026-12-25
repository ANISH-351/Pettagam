import "server-only";
import { getTranslations } from "next-intl/server";
import { can } from "@/lib/permissions";
import { getCurrentUser, type CurrentUser } from "@/server/auth/current-user";
import { columnText, type ImportModule } from "./module";
import { workbookResponse, type SheetCell } from "./workbook";

/** For the import downloads: the user, or the answer to send when they may not have the file. */
export async function downloadUser(module: Pick<ImportModule, "permission">): Promise<CurrentUser | Response> {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.mustChangePassword || !can(user.role, module.permission)) return new Response(null, { status: 403 });
  return user;
}

/** The Excel file to fill in: headings in the user's language (with `rows` below them), and "How to fill". */
export async function templateResponse(module: ImportModule, fileName: string, rows: SheetCell[][] = []): Promise<Response> {
  const t = await getTranslations();
  const headings = module.fields.map(({ key }) => columnText(t, module.type, "columns", key));
  return workbookResponse(fileName, [
    { name: t(`imports.${module.type}.templateSheet`), rows: [headings, ...rows] },
    {
      name: t("imports.howToSheet"),
      rows: [
        [t("imports.howToColumn"), t("imports.howToWhat"), t("imports.howToExample")],
        ...module.fields.map(({ key }, i) => [headings[i], columnText(t, module.type, "howTo", key), module.examples[key] ?? ""]),
      ],
    },
  ]);
}
