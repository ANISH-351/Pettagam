"use server";

import { runImport, saveMatches, undoImport, uploadFile } from "@/features/imports/steps";
import type { FormState } from "@/lib/forms";
import { CUSTOMER_IMPORT } from "./import-module";

// The steps are shared with the other imports (features/imports/steps.ts); each checks the permission.

export async function uploadCustomersAction(_previous: FormState<{ token: string }>, formData: FormData) {
  return uploadFile(CUSTOMER_IMPORT, formData);
}

export async function saveCustomerMatchesAction(_previous: FormState<{ token: string }>, formData: FormData) {
  return saveMatches(CUSTOMER_IMPORT, formData);
}

export async function importCustomersAction(_previous: FormState<{ id: string }>, formData: FormData) {
  return runImport(CUSTOMER_IMPORT, formData);
}

export async function undoCustomerImportAction(batchId: string) {
  return undoImport(CUSTOMER_IMPORT, batchId);
}
