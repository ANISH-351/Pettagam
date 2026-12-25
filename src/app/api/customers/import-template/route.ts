import { CUSTOMER_IMPORT } from "@/features/customers/import-module";
import { downloadUser, templateResponse } from "@/features/imports/template";

// The empty Excel file to fill in with customers.
export async function GET() {
  const user = await downloadUser(CUSTOMER_IMPORT);
  return user instanceof Response ? user : templateResponse(CUSTOMER_IMPORT, "customers-template.xlsx");
}
