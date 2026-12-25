import { Users } from "lucide-react";
import { undoCustomerImportAction } from "@/features/customers/import-actions";
import { CUSTOMER_IMPORT } from "@/features/customers/import-module";
import { ImportResult } from "@/features/imports/components/import-result";

export default function CustomerImportResultPage({ params }: PageProps<"/customers/import/[id]">) {
  return (
    <ImportResult
      module={CUSTOMER_IMPORT}
      params={params}
      undoAction={undoCustomerImportAction}
      listIcon={<Users aria-hidden />}
    />
  );
}
