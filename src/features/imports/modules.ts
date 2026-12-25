import "server-only";
import type { ImportType } from "@/generated/prisma/enums";
import { CUSTOMER_IMPORT } from "@/features/customers/import-module";
import { ITEM_IMPORT } from "@/features/items/import-module";
import type { ImportModule } from "./module";

/** Every kind of import, for the downloads that work for all of them. */
export const IMPORT_MODULES: Record<ImportType, ImportModule> = {
  CUSTOMERS: CUSTOMER_IMPORT,
  ITEMS: ITEM_IMPORT,
};
