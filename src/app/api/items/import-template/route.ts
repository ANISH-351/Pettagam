import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { downloadUser, templateResponse } from "@/features/imports/template";
import { ITEM_IMPORT } from "@/features/items/import-module";
import { createScopedClient } from "@/server/tenant";

// The Excel file to fill in with items. `?with=items` has the company's items in it already ("Download
// my items"): change the rates and import it again.
export async function GET(request: NextRequest) {
  const user = await downloadUser(ITEM_IMPORT);
  if (user instanceof Response) return user;
  if (request.nextUrl.searchParams.get("with") !== "items") return templateResponse(ITEM_IMPORT, "items-template.xlsx");

  const tu = await getTranslations("units");
  const items = await createScopedClient(user.companyId).item.findMany({
    where: { deletedAt: null },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  // In the order of ITEM_IMPORT_KEYS. The rate and GST are real numbers, so Excel can calculate with them.
  const rows = items.map((item) => [
    item.name,
    item.hsnCode ?? "",
    tu(item.unit),
    Number(item.gstRate),
    item.defaultRate === null ? "" : Number(item.defaultRate),
    item.category ?? "",
    item.description ?? "",
  ]);
  return templateResponse(ITEM_IMPORT, "my-items.xlsx", rows);
}
