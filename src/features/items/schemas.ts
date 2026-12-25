import { z } from "zod";
import { GST_RATES } from "@/lib/gst";
import { singleSpaces } from "@/lib/text";
import { UNITS } from "@/lib/units";
import { err, oneOf, optionalAmount, optionalText } from "@/lib/validation";

/** Every field of the item form, in form order. They are also the columns of the Item table. */
export const ITEM_FIELDS = ["name", "unit", "gstRate", "defaultRate", "hsnCode", "category", "description"] as const;
export type ItemField = (typeof ITEM_FIELDS)[number];

export const ITEM_NAME_MAX = 150;
export const CATEGORY_MAX = 60;

/** "6109.10.00" and "6109 10 00" → "61091000". Goods have 4, 6 or 8 digits, job work and services (SAC) 4 or 6. */
export const cleanHsn = (text: string) => text.replace(/[\s.]/g, "");
export const isHsn = (text: string) => /^(\d{4}|\d{6}|\d{8})$/.test(text);

const hsnCode = z.string().transform((value, ctx) => {
  const code = cleanHsn(value);
  if (code === "") return null;
  if (!isHsn(code)) {
    ctx.addIssue({ code: "custom", message: err("invalidHsn") });
    return z.NEVER;
  }
  return code;
});

export const itemSchema = z.object({
  // Single spaces: "Polo  T-shirt" and "Polo T-shirt" are the same name.
  name: z
    .string()
    .overwrite(singleSpaces)
    .min(1, { error: err("required") })
    .max(ITEM_NAME_MAX, { error: err("tooLong") }),
  unit: oneOf(UNITS),
  gstRate: z.enum(GST_RATES, { error: err("pickGstRate") }),
  defaultRate: optionalAmount,
  hsnCode,
  category: z.string().overwrite(singleSpaces).pipe(optionalText(CATEGORY_MAX)),
  description: optionalText(500),
});

export type ItemInput = z.output<typeof itemSchema>;
