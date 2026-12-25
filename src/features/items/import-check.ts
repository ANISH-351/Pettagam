import "server-only";
import type { Translator } from "@/features/imports/module";
import type { CheckedRow } from "@/features/imports/rows";
import type { Upload } from "@/features/imports/upload-store";
import { GST_RATES, gstRateText } from "@/lib/gst";
import { formatMoney } from "@/lib/money";
import { isUnit } from "@/lib/units";
import { decodeError, type ErrorKey } from "@/lib/validation";
import type { AppContext } from "@/server/auth/current-user";
import type { ScopedDb } from "@/server/tenant";
import type { ItemImportKey } from "./import-fields";
import { checkItemRows, type CheckedItem, type ExistingItem, type ItemMessage } from "./import-rows";

/** A checked row with its messages in the user's language. */
export type ItemRow = CheckedRow & Pick<CheckedItem, "data" | "fill">;

/** Items that aren't deleted, as the row check wants them. */
async function existingItems(db: ScopedDb): Promise<ExistingItem[]> {
  const items = await db.item.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      unit: true,
      gstRate: true,
      defaultRate: true,
      hsnCode: true,
      category: true,
      description: true,
    },
    orderBy: { createdAt: "asc" },
  });
  return items.map((item) => ({
    ...item,
    gstRate: gstRateText(item.gstRate),
    defaultRate: item.defaultRate?.toFixed(2) ?? null,
  }));
}

/** Checks every row of an upload against the form rules, the rest of the file and the saved items. */
export async function checkItemUpload({ db }: Pick<AppContext, "db">, upload: Upload, t: Translator): Promise<ItemRow[]> {
  const { unit, gstRate } = upload.defaults;
  const rows = checkItemRows(upload.rows, upload.matches as Record<ItemImportKey, number | null>, {
    existing: await existingItems(db),
    updateExisting: upload.updateExisting,
    defaultUnit: isUnit(unit) ? unit : null,
    defaultGstRate: GST_RATES.find((rate) => rate === gstRate) ?? null,
  });
  return rows.map((row) => ({ ...row, messages: row.messages.map((message) => messageText(t, message)) }));
}

/** One message about a row, in the user's language. */
function messageText(t: Translator, message: ItemMessage): string {
  const problem = (field: ItemImportKey, text: string) =>
    t("imports.problem", { field: t(`imports.ITEMS.columns.${field}`), problem: text });
  switch (message.kind) {
    case "field": {
      const { key, params } = decodeError(message.error);
      return problem(message.field, t(`errors.${key as ErrorKey}`, params));
    }
    case "unknownUnit":
      return problem("unit", t("imports.ITEMS.unknownUnit", { value: message.value }));
    case "oldGstRate":
      return problem("gstRate", t("imports.ITEMS.oldGstRate", { rate: message.rate }));
    case "unknownGstRate":
      return problem("gstRate", t("imports.ITEMS.unknownGstRate", { value: message.value }));
    case "rateChange":
      return t("imports.ITEMS.rateChange", {
        from: message.from ? formatMoney(message.from) : t("items.noRate"),
        to: formatMoney(message.to),
      });
    case "filledIn":
      return t("imports.ITEMS.filledIn", { field: t(`imports.ITEMS.columns.${message.field}`), value: message.value });
    case "unitDiffers":
      return t("imports.ITEMS.unitDiffers", { saved: t(`units.${message.saved}`), file: t(`units.${message.file}`) });
    default: {
      const { kind, ...values } = message;
      return t(`imports.ITEMS.${kind}`, values);
    }
  }
}
