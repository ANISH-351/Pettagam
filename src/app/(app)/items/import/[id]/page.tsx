import { Package } from "lucide-react";
import { ImportResult } from "@/features/imports/components/import-result";
import { undoItemImportAction } from "@/features/items/import-actions";
import { ITEM_IMPORT } from "@/features/items/import-module";

export default function ItemImportResultPage({ params }: PageProps<"/items/import/[id]">) {
  return (
    <ImportResult module={ITEM_IMPORT} params={params} undoAction={undoItemImportAction} listIcon={<Package aria-hidden />} />
  );
}
