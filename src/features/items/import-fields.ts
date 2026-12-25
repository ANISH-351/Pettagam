import type { ImportField } from "@/features/imports/match-columns";
import type { ItemField } from "./schemas";

/** The columns of the import template, in order. Labels are in messages: `imports.ITEMS.columns.<key>`. */
export const ITEM_IMPORT_KEYS = [
  "name",
  "hsnCode",
  "unit",
  "gstRate",
  "defaultRate",
  "category",
  "description",
] as const satisfies readonly ItemField[];
export type ItemImportKey = (typeof ITEM_IMPORT_KEYS)[number];

/**
 * Headings that mean each field, best first: our own template (English and Tamil), then what Tally,
 * Busy, Vyapar and home-made lists use. Capitals, dots and spaces don't matter.
 */
const HEADINGS: Record<ItemImportKey, readonly string[]> = {
  name: [
    "Item name", "Item பெயர்", "Name of item", "Stock item", "Stock item name", "Name of stock item", "Product name",
    "Product", "Item", "Name of product", "Description of goods", "Goods", "Goods name", "Material", "Material name",
    "Service name", "Particulars", "Name", "பொருள் பெயர்", "பொருளின் பெயர்", "பொருள்", "பெயர்",
  ],
  hsnCode: [
    "HSN / SAC", "HSN/SAC code", "HSN code", "HSN", "HSN no", "HSN number", "HSN/SAC no", "SAC", "SAC code",
    "Tariff", "Tariff code", "HSN எண்",
  ],
  unit: [
    "Unit", "Units", "UOM", "Unit of measure", "Unit of measurement", "Base unit", "Base units", "Main unit", "Unit name",
    "UQC", "Per", "அலகு",
  ],
  gstRate: [
    "GST %", "GST rate", "GST rate %", "GST", "GST percent", "GST percentage", "Tax %", "Tax rate", "Tax rate %", "Tax",
    "IGST %", "IGST rate", "IGST", "Integrated tax", "Integrated tax rate", "Rate of tax", "Rate of GST", "Rate of duty",
    "GST slab", "Rate %", "GST விகிதம்", "ஜிஎஸ்டி",
  ],
  defaultRate: [
    "Rate (before GST)", "விலை (GST இல்லாமல்)", "Selling price", "Sales price", "Sale price", "Selling rate", "Sales rate",
    "Sale rate", "Standard selling price", "Standard price", "Basic rate", "Basic price", "Wholesale rate", "Wholesale price",
    "Unit price", "Unit rate", "Price per unit", "Item rate", "Item price", "Rate", "Price", "Rate (₹)", "Rate Rs",
    "விற்பனை விலை", "விலை", "ரேட்",
  ],
  category: [
    "Category", "வகை", "Item category", "Product category", "Stock category", "Stock group", "Item group", "Product group",
    "Group", "Group name", "Under", "Item type", "Product type", "Type", "பிரிவு",
  ],
  description: [
    "Description", "விளக்கம்", "Item description", "Product description", "Details", "Specification", "Specifications",
    "Notes", "Remarks", "குறிப்பு",
  ],
};

/** A longer heading with one of these words is something else: "Purchase rate" is not what you sell at. */
const AVOID: Partial<Record<ItemImportKey, readonly string[]>> = {
  name: [
    "group", "category", "code", "no", "number", "id", "type", "brand", "company", "party", "customer", "supplier", "unit",
    "qty", "quantity", "rate", "price", "value", "amount", "hsn", "alias", "tax", "gst",
  ],
  hsnCode: ["description", "desc", "name"],
  unit: ["price", "rate", "cost", "value", "qty", "quantity", "alternate", "alternative", "secondary", "conversion"],
  gstRate: ["cgst", "sgst", "utgst", "central", "state", "cess", "amount", "type", "with", "incl", "including", "inclusive"],
  defaultRate: [
    "purchase", "buying", "cost", "mrp", "incl", "including", "inclusive", "with", "gst", "cgst", "sgst", "igst", "cess", "tax",
    "discount", "percent", "percentage", "opening", "closing", "stock", "old", "last", "retail", "date", "code", "list",
  ],
  category: ["supply", "tax", "gst", "taxability", "unit", "registration"],
  description: ["hsn", "tax"],
};

export const ITEM_IMPORT_FIELDS: readonly ImportField<ItemImportKey>[] = ITEM_IMPORT_KEYS.map((key) => ({
  key,
  headings: HEADINGS[key],
  avoid: AVOID[key],
  required: key === "name",
}));

/** Sample values for the "How to fill" sheet of the template. */
export const ITEM_IMPORT_EXAMPLES: Record<ItemImportKey, string> = {
  name: "Round neck T-shirt 180 GSM",
  hsnCode: "6109",
  unit: "pcs",
  gstRate: "5",
  defaultRate: "185",
  category: "T-shirts",
  description: "S to XXL, 6 colours",
};
