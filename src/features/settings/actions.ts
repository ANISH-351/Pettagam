"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { DocType } from "@/generated/prisma/enums";
import { financialYear, todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { formatDocNumber } from "@/lib/numbering";
import { diffFields, logActivity } from "@/server/activity-log";
import { getActionContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { DOC_TYPES, highestUsedNumber, nextNumbers } from "@/server/numbering";
import {
  BANK_FIELDS,
  bankSchema,
  COMPANY_FIELDS,
  companySchema,
  DOCUMENT_SETTING_FIELDS,
  DOCUMENTS_FORM_FIELDS,
  documentsSchema,
  PREFIX_FIELDS,
} from "./schemas";

async function noPermission(): Promise<FormState> {
  const t = await getTranslations("errors");
  return { status: "error", message: t("noPermission") };
}

async function invalid(error: Parameters<typeof translatedFieldErrors>[0], values: Record<string, string>) {
  const t = await getTranslations("errors");
  return {
    status: "error",
    message: t("formHasErrors"),
    fieldErrors: await translatedFieldErrors(error),
    values,
  } satisfies FormState;
}

export async function saveCompanyAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return noPermission();
  const raw = readForm(formData, COMPANY_FIELDS);
  const parsed = companySchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, raw);

  const { db, user } = ctx;
  const data = parsed.data;
  await db.$transaction(async (tx) => {
    const before = await tx.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const changes = diffFields(before, data, COMPANY_FIELDS);
    if (!changes) return;
    await tx.company.update({ where: { id: user.companyId }, data });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: data.name,
      action: "update",
      changes,
    });
  });

  refresh();
  const t = await getTranslations("common");
  return { status: "success", message: t("saved") };
}

export async function saveBankAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return noPermission();
  const raw = readForm(formData, BANK_FIELDS);
  const parsed = bankSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, raw);

  const { db, user } = ctx;
  const data = parsed.data;
  await db.$transaction(async (tx) => {
    const before = await tx.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const changes = diffFields(before, data, BANK_FIELDS);
    if (!changes) return;
    await tx.company.update({ where: { id: user.companyId }, data });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: before.name,
      action: "update",
      changes,
    });
  });

  refresh();
  const t = await getTranslations("common");
  return { status: "success", message: t("saved") };
}

export async function saveDocumentsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return noPermission();
  const raw = readForm(formData, DOCUMENTS_FORM_FIELDS);
  const parsed = documentsSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, raw);

  const { db, user } = ctx;
  const data = parsed.data;
  const fy = financialYear(todayIST());
  const prefixFor: Record<DocType, string> = {
    QUOTATION: data.quotationPrefix,
    ORDER: data.orderPrefix,
    INVOICE: data.invoicePrefix,
    RECEIPT: data.receiptPrefix,
  };
  const wanted: Record<DocType, number> = {
    QUOTATION: data.nextNumber_QUOTATION,
    ORDER: data.nextNumber_ORDER,
    INVOICE: data.nextNumber_INVOICE,
    RECEIPT: data.nextNumber_RECEIPT,
  };

  // A next number at or below one already used this year would give two documents the same number.
  const te = await getTranslations("errors");
  const fieldErrors: Record<string, string> = {};
  for (const docType of DOC_TYPES) {
    const highest = await highestUsedNumber(db, docType, prefixFor[docType], fy);
    if (wanted[docType] <= highest) {
      fieldErrors[`nextNumber_${docType}`] = te("nextNumberTooLow", {
        number: formatDocNumber(prefixFor[docType], fy, highest),
        min: highest + 1,
      });
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: te("formHasErrors"), fieldErrors, values: raw };
  }

  const companyData = {
    quotationPrefix: data.quotationPrefix,
    orderPrefix: data.orderPrefix,
    invoicePrefix: data.invoicePrefix,
    receiptPrefix: data.receiptPrefix,
    defaultCreditDays: data.defaultCreditDays,
    quoteValidityDays: data.quoteValidityDays,
    followUpDays: data.followUpDays,
    docLanguage: data.docLanguage,
    roundOffTotals: data.roundOffTotals,
    quotationTerms: data.quotationTerms,
    invoiceTerms: data.invoiceTerms,
  };

  await db.$transaction(async (tx) => {
    const before = await tx.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const current = await nextNumbers(tx, fy);
    const changes = diffFields(before, companyData, [...PREFIX_FIELDS, ...DOCUMENT_SETTING_FIELDS]) ?? {};

    for (const docType of DOC_TYPES) {
      if (current[docType] === wanted[docType]) continue;
      changes[`nextNumber_${docType}`] = [current[docType], wanted[docType]];
      await tx.documentSequence.upsert({
        where: {
          companyId_docType_financialYear: { companyId: user.companyId, docType, financialYear: fy },
        },
        create: { companyId: user.companyId, docType, financialYear: fy, nextNumber: wanted[docType] },
        update: { nextNumber: wanted[docType] },
      });
    }
    if (Object.keys(changes).length === 0) return;

    await tx.company.update({ where: { id: user.companyId }, data: companyData });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: before.name,
      action: "update",
      changes,
    });
  });

  refresh();
  const t = await getTranslations("common");
  return { status: "success", message: t("saved") };
}

// ── Logo ──

const MAX_LOGO_BYTES = 1024 * 1024;

/** Trust the file's first bytes, not its name or the browser's claim. SVG is refused (it can carry scripts). */
function sniffImageType(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  const starts = (...values: number[]) => values.every((value, i) => bytes[i] === value);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function uploadLogoAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return noPermission();
  const t = await getTranslations("settings.company");

  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: t("logoEmpty") };
  if (file.size > MAX_LOGO_BYTES) return { status: "error", message: t("logoTooBig") };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = sniffImageType(bytes);
  if (!mimeType) return { status: "error", message: t("logoBadType") };

  const { db, user } = ctx;
  await db.$transaction(async (tx) => {
    await tx.companyLogo.upsert({
      where: { companyId: user.companyId },
      create: { companyId: user.companyId, data: bytes, mimeType },
      update: { data: bytes, mimeType },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: user.companyName,
      action: "logo_upload",
      meta: { bytes: bytes.length, mimeType },
    });
  });

  refresh();
  return { status: "success", message: t("logoSaved") };
}

export async function removeLogoAction(): Promise<FormState> {
  const ctx = await getActionContext("settings.manage");
  if (!ctx) return noPermission();
  const t = await getTranslations("settings.company");

  const { db, user } = ctx;
  await db.$transaction(async (tx) => {
    const { count } = await tx.companyLogo.deleteMany({ where: { companyId: user.companyId } });
    if (count === 0) return;
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "company",
      entityId: user.companyId,
      entityLabel: user.companyName,
      action: "logo_remove",
    });
  });

  refresh();
  return { status: "success", message: t("logoRemoved") };
}
