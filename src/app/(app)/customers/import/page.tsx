import {
  importCustomersAction,
  saveCustomerMatchesAction,
  undoCustomerImportAction,
  uploadCustomersAction,
} from "@/features/customers/import-actions";
import { CUSTOMER_IMPORT } from "@/features/customers/import-module";
import { ImportWizard } from "@/features/imports/components/import-wizard";

export default function ImportCustomersPage({ searchParams }: PageProps<"/customers/import">) {
  return (
    <ImportWizard
      module={CUSTOMER_IMPORT}
      actions={{
        upload: uploadCustomersAction,
        saveMatches: saveCustomerMatchesAction,
        run: importCustomersAction,
        undo: undoCustomerImportAction,
      }}
      templateHref="/api/customers/import-template"
      searchParams={searchParams}
    />
  );
}
