// 20 things a Tiruppur knitwear unit sells or does. Rates are made up. HSN codes and GST rates were
// looked up on 23-12-2026 for the demo only: have an accountant confirm them before real bills.
// Garments (HSN 61) are 5% up to ₹2,500 a piece and 18% above that.

export type DemoItem = {
  name: string;
  hsnCode?: string;
  unit: "PCS" | "KGS" | "MTR" | "DOZ" | "BAG" | "ROL";
  gstRate: "0" | "5" | "18" | "40";
  defaultRate?: string;
  category: string;
  description?: string;
  /** Who added it, and how many days ago. */
  addedBy: "demo-user-owner" | "demo-user-sales";
  daysAgo: number;
  /** The rate before the last price change, for the item's history. */
  oldRate?: { rate: string; daysAgo: number };
};

export const DEMO_ITEMS: DemoItem[] = [
  { name: "Round neck T-shirt 180 GSM", hsnCode: "6109", unit: "PCS", gstRate: "5", defaultRate: "185.00", category: "T-shirts", description: "100% cotton, S to XXL, 8 colours", addedBy: "demo-user-owner", daysAgo: 88, oldRate: { rate: "175.00", daysAgo: 21 } },
  { name: "Round neck T-shirt 160 GSM", hsnCode: "6109", unit: "PCS", gstRate: "5", defaultRate: "155.00", category: "T-shirts", description: "100% cotton, S to XXL", addedBy: "demo-user-owner", daysAgo: 88 },
  { name: "Polo T-shirt 220 GSM", hsnCode: "6105", unit: "PCS", gstRate: "5", defaultRate: "285.00", category: "T-shirts", description: "Collar and 2 buttons, company logo possible", addedBy: "demo-user-owner", daysAgo: 88 },
  { name: "Export surplus T-shirts, mixed", unit: "PCS", gstRate: "5", category: "T-shirts", description: "Sizes and colours as available", addedBy: "demo-user-sales", daysAgo: 12 },
  { name: "Kids T-shirt, printed", hsnCode: "6109", unit: "PCS", gstRate: "5", defaultRate: "110.00", category: "Kids wear", description: "2 to 12 years", addedBy: "demo-user-owner", daysAgo: 86 },
  { name: "Baby romper", hsnCode: "6111", unit: "PCS", gstRate: "5", defaultRate: "140.00", category: "Kids wear", description: "0 to 18 months, soft interlock", addedBy: "demo-user-sales", daysAgo: 40 },
  { name: "Ladies leggings, ankle length", hsnCode: "6104", unit: "PCS", gstRate: "5", defaultRate: "145.00", category: "Leggings", description: "Cotton lycra, 20 colours", addedBy: "demo-user-owner", daysAgo: 86 },
  { name: "Ladies leggings, full length", hsnCode: "6104", unit: "PCS", gstRate: "5", defaultRate: "160.00", category: "Leggings", description: "Cotton lycra, 20 colours", addedBy: "demo-user-owner", daysAgo: 86 },
  { name: "Men's vest, white", hsnCode: "6109", unit: "DOZ", gstRate: "5", defaultRate: "840.00", category: "Innerwear", description: "80 to 100 cm", addedBy: "demo-user-owner", daysAgo: 85 },
  { name: "Men's brief", hsnCode: "6107", unit: "DOZ", gstRate: "5", defaultRate: "960.00", category: "Innerwear", description: "Assorted colours", addedBy: "demo-user-owner", daysAgo: 85 },
  { name: "Ladies panties", hsnCode: "6108", unit: "DOZ", gstRate: "5", defaultRate: "720.00", category: "Innerwear", description: "Printed, assorted", addedBy: "demo-user-owner", daysAgo: 85 },
  { name: "Hoodie, fleece 300 GSM", hsnCode: "6110", unit: "PCS", gstRate: "5", defaultRate: "620.00", category: "Hoodies", description: "Kangaroo pocket, S to XXL", addedBy: "demo-user-sales", daysAgo: 60 },
  { name: "Sweatshirt, round neck", hsnCode: "6110", unit: "PCS", gstRate: "5", defaultRate: "480.00", category: "Hoodies", description: "Fleece 280 GSM", addedBy: "demo-user-sales", daysAgo: 60 },
  { name: "Winter jacket, premium", hsnCode: "6101", unit: "PCS", gstRate: "18", defaultRate: "2850.00", category: "Hoodies", description: "Export quality, above ₹2,500 so 18% GST", addedBy: "demo-user-owner", daysAgo: 45 },
  { name: "Single jersey fabric 180 GSM", hsnCode: "6006", unit: "KGS", gstRate: "5", defaultRate: "410.00", category: "Fabric", description: "Combed cotton, dyed", addedBy: "demo-user-owner", daysAgo: 84 },
  { name: "Rib fabric 1x1", hsnCode: "6006", unit: "KGS", gstRate: "5", defaultRate: "455.00", category: "Fabric", description: "Cotton, for necks and cuffs", addedBy: "demo-user-owner", daysAgo: 84 },
  { name: "Interlock fabric 200 GSM", hsnCode: "6006", unit: "KGS", gstRate: "5", defaultRate: "440.00", category: "Fabric", description: "Cotton, dyed", addedBy: "demo-user-owner", daysAgo: 84 },
  { name: "T-shirt stitching", hsnCode: "9988", unit: "PCS", gstRate: "5", defaultRate: "32.00", category: "Job work", description: "Cut pieces from the customer", addedBy: "demo-user-owner", daysAgo: 80 },
  { name: "Fabric knitting", hsnCode: "9988", unit: "KGS", gstRate: "5", defaultRate: "24.00", category: "Job work", description: "Yarn from the customer", addedBy: "demo-user-owner", daysAgo: 80 },
  { name: "Sample design and pattern", hsnCode: "998391", unit: "PCS", gstRate: "18", defaultRate: "1500.00", category: "Job work", description: "One style, 2 samples", addedBy: "demo-user-sales", daysAgo: 30 },
];
