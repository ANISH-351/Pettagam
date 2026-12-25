import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { ImportWizard } from "@/features/imports/components/import-wizard";
import {
  importItemsAction,
  saveItemMatchesAction,
  undoItemImportAction,
  uploadItemsAction,
} from "@/features/items/import-actions";
import { ITEM_IMPORT } from "@/features/items/import-module";

const TEMPLATE = "/api/items/import-template";

export default async function ImportItemsPage({ searchParams }: PageProps<"/items/import">) {
  const t = await getTranslations("imports.ITEMS");
  return (
    <ImportWizard
      module={ITEM_IMPORT}
      actions={{
        upload: uploadItemsAction,
        saveMatches: saveItemMatchesAction,
        run: importItemsAction,
        undo: undoItemImportAction,
      }}
      templateHref={TEMPLATE}
      moreTemplates={
        <div className="grid grid-cols-1 gap-2 border-t pt-4">
          <p className="text-sm text-muted-foreground">{t("downloadMineText")}</p>
          <div>
            <a href={`${TEMPLATE}?with=items`} download className={buttonVariants({ variant: "outline" })}>
              <Download aria-hidden />
              {t("downloadMine")}
            </a>
          </div>
        </div>
      }
      searchParams={searchParams}
    />
  );
}
