"use server";

import { runImport, saveMatches, undoImport, uploadFile } from "@/features/imports/steps";
import type { FormState } from "@/lib/forms";
import { ITEM_IMPORT } from "./import-module";

// The steps are shared with the other imports (features/imports/steps.ts); each checks the permission.

export async function uploadItemsAction(_previous: FormState<{ token: string }>, formData: FormData) {
  return uploadFile(ITEM_IMPORT, formData);
}

export async function saveItemMatchesAction(_previous: FormState<{ token: string }>, formData: FormData) {
  return saveMatches(ITEM_IMPORT, formData);
}

export async function importItemsAction(_previous: FormState<{ id: string }>, formData: FormData) {
  return runImport(ITEM_IMPORT, formData);
}

export async function undoItemImportAction(batchId: string) {
  return undoImport(ITEM_IMPORT, batchId);
}
