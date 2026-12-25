import { randomBytes } from "node:crypto";
import en from "../../messages/en.json";
import ta from "../../messages/ta.json";
import { documentTotals, lineSummary } from "../../src/features/documents/lines";
import { docTax } from "../../src/features/documents/tax";
import { autoFollowUpDates } from "../../src/features/follow-ups/auto-dates";
import { fillTemplate } from "../../src/features/messages/placeholders";
import { quoteLabel } from "../../src/features/quotations/label";
import { firstDates } from "../../src/features/quotations/versions";
import type { Prisma } from "../../src/generated/prisma/client";
import { addDays, financialYear, formatDate, todayIST } from "../../src/lib/dates";
import { formatMoney } from "../../src/lib/money";
import { formatDocNumber } from "../../src/lib/numbering";
import type { RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_QUOTATIONS } from "./data/quotations";

// Puts data/quotations.ts into the database the way the app itself would have written it: versions,
// totals, last rates, links, follow-ups, the history and the next number.

const HOUR = 60 * 60 * 1000;
const both = <T>(language: "EN" | "TA", english: T, tamil: T) => (language === "TA" ? tamil : english);

export async function createDemoQuotations(db: RawPrismaClient, companyId: string): Promise<number> {
  const [company, customers, items, enquiries, users] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.customer.findMany({ where: { companyId } }),
    db.item.findMany({ where: { companyId } }),
    db.enquiry.findMany({ where: { companyId }, select: { id: true, name: true } }),
    db.user.findMany({ where: { companyId }, select: { id: true, language: true } }),
  ]);
  const named = <T extends { name: string }>(rows: T[], name: string): T => {
    const row = rows.find((known) => known.name === name);
    if (!row) throw new Error(`The demo data has nothing called ${name}.`);
    return row;
  };
  const today = todayIST();

  const quotations: Prisma.QuotationCreateManyInput[] = [];
  const versions: Prisma.QuotationVersionCreateManyInput[] = [];
  const lines: Prisma.QuotationItemCreateManyInput[] = [];
  const links: Prisma.PublicLinkCreateManyInput[] = [];
  const followUps: Prisma.FollowUpCreateManyInput[] = [];
  const log: Prisma.ActivityLogCreateManyInput[] = [];
  const rates = new Map<string, Prisma.CustomerItemRateCreateManyInput>();
  const used: Record<string, number> = {}; // numbers taken, by financial year

  DEMO_QUOTATIONS.forEach((demo, index) => {
    const id = `demo-quotation-${String(index + 1).padStart(2, "0")}`;
    const customer = named(customers, demo.customer);
    const language = demo.language ?? "EN";
    const writes = users.find((user) => user.id === demo.by)?.language ?? "EN";
    const first = demo.versions[0];
    const last = demo.versions[demo.versions.length - 1];
    const fy = financialYear(addDays(today, -first.madeDaysAgo));
    used[fy] = (used[fy] ?? 0) + 1;
    const number = formatDocNumber(company.quotationPrefix, fy, used[fy]);
    const tax = docTax(customer, {
      stateCode: company.stateCode,
      withGst: company.gstin !== null,
      roundOffTotals: company.roundOffTotals,
    });
    const token = randomBytes(32).toString("base64url");
    const closed = demo.won ?? demo.lost;
    const entry = { companyId, userId: demo.by, entityType: "quotation", entityId: id, entityLabel: quoteLabel({ number, customer }) };
    let latest = { ...firstDates(today, company.quoteValidityDays), grandTotal: "0" };

    demo.versions.forEach((version, i) => {
      const revision = i + 1;
      const versionId = `${id}-v${revision}`;
      const own = version.lines.map((line) => {
        const item = named(items, line.item);
        return {
          item,
          description: line.description ?? item.description,
          qty: line.qty,
          rate: line.rate ?? item.defaultRate?.toFixed(2) ?? "0",
          discountType: line.percentOff ? ("PERCENT" as const) : null,
          discountValue: line.percentOff ?? null,
          gstRate: item.gstRate.toString(),
        };
      });
      const result = documentTotals(own, tax);
      const grandTotal = result.totals.grandTotal.toFixed(2);
      const before = i > 0 ? latest.grandTotal : null;
      const dates = firstDates(addDays(today, -(version.sentDaysAgo ?? version.madeDaysAgo)), company.quoteValidityDays);
      const sentAt = version.sentDaysAgo === undefined ? null : at(version.sentDaysAgo, 3);
      latest = { ...dates, grandTotal };

      versions.push({
        id: versionId,
        companyId,
        quotationId: id,
        revision,
        ...dates,
        language,
        notes: version.notes ?? null,
        terms: company.quotationTerms,
        sentAt,
        createdById: demo.by,
        createdAt: at(version.madeDaysAgo),
        taxType: tax.taxType,
        placeOfSupply: tax.placeOfSupply,
        ...result.totals,
      });
      own.forEach(({ item, ...line }, sortOrder) => {
        const amounts = result.lines[sortOrder];
        lines.push({
          companyId,
          versionId,
          itemId: item.id,
          sortOrder,
          name: item.name,
          hsnCode: item.hsnCode,
          unit: item.unit,
          ...line,
          discountAmount: amounts.discountAmount,
          taxableAmount: amounts.taxableAmount,
          cgstAmount: amounts.cgstAmount,
          sgstAmount: amounts.sgstAmount,
          igstAmount: amounts.igstAmount,
          lineTotal: amounts.lineTotal,
        });
        if (sentAt) {
          rates.set(`${customer.id}:${item.id}`, {
            companyId,
            customerId: customer.id,
            itemId: item.id,
            rate: line.rate,
            discountType: line.discountType,
            discountValue: line.discountValue,
            sourceType: "quotation",
            sourceNumber: number,
            sourceDate: dates.quoteDate,
          });
        }
      });

      const lineTexts = Object.fromEntries(
        own.map((line) => [`line:${line.item.name}`, [null, lineSummary(line, en.units[line.item.unit])]]),
      );
      log.push({
        ...entry,
        action: before ? "update" : "create",
        changes: before
          ? { version: [revision - 1, revision], grandTotal: [before, grandTotal] }
          : { grandTotal: [null, grandTotal], ...lineTexts },
        createdAt: at(version.madeDaysAgo),
      });
      if (version.sentDaysAgo === undefined) return;

      const amount = formatMoney(grandTotal);
      const to = customer.whatsappPhone ?? customer.phone;
      const sentChanges = { status: ["DRAFT", "SENT"], ...(revision > 1 ? { version: [null, revision] } : {}) };
      const message = fillTemplate("QUOTATION_SEND", both(language, en, ta).messageTemplates.QUOTATION_SEND, {
        customer_name: customer.contactPerson ?? customer.name,
        number,
        amount,
        valid_until: formatDate(dates.validUntil),
        link: `${process.env.APP_URL ?? "http://localhost:3000"}/p/${token}`,
        company_name: company.name,
      });
      log.push({
        ...entry,
        action: "whatsapp",
        changes: { sentTo: [null, to], ...sentChanges },
        meta: { message },
        createdAt: at(version.sentDaysAgo, 3),
      });

      // The app's own follow-ups. Those of an older version were closed when the next one was sent.
      const newest = version === last;
      autoFollowUpDates(company.followUpDays, dates.quoteDate).forEach((dueDate, n) => {
        const answer = newest ? demo.answers?.[n] : undefined;
        const texts = both(writes, en, ta).followUps;
        const replaced = texts.replacedNote.replace("{number}", number).replace("{version}", String(revision + 1));
        const status = answer ? "DONE" : !newest || closed ? "CANCELLED" : "OPEN";
        const doneDaysAgo = answer ? Math.max(0, Math.round((today.getTime() - dueDate.getTime()) / (24 * HOUR))) : (closed?.daysAgo ?? last.sentDaysAgo ?? 0);
        followUps.push({
          companyId,
          customerId: customer.id,
          quotationId: id,
          note: texts.autoNote.replace("{number}", number).replace("{amount}", amount),
          dueDate,
          isAuto: true,
          status,
          outcome: answer ?? (newest ? null : replaced),
          doneAt: status === "OPEN" ? null : at(doneDaysAgo, 4),
          assignedToId: demo.by,
          createdById: demo.by,
          createdAt: at(version.sentDaysAgo!, 3),
        });
      });
    });

    const { grandTotal, ...dates } = latest;
    const sent = demo.versions.filter((version) => version.sentDaysAgo !== undefined);
    const newestSent = sent.at(-1);
    quotations.push({
      id,
      companyId,
      number,
      customerId: customer.id,
      enquiryId: demo.enquiry ? named(enquiries, demo.enquiry).id : null,
      status: demo.won ? "WON" : demo.lost ? "LOST" : last.sentDaysAgo === undefined ? "DRAFT" : "SENT",
      currentRevision: demo.versions.length,
      ...dates,
      grandTotal,
      sentAt: newestSent ? at(newestSent.sentDaysAgo!, 3) : null,
      closedAt: closed ? at(closed.daysAgo, 5) : null,
      lostReason: demo.lost?.reason ?? null,
      lostNote: demo.lost?.note ?? null,
      createdById: demo.by,
      createdAt: at(first.madeDaysAgo),
    });
    if (sent.length > 0) {
      links.push({
        companyId,
        token,
        type: "QUOTATION",
        quotationVersionId: `${id}-v1`,
        language,
        viewCount: demo.opened?.times ?? 0,
        lastViewedAt: demo.opened ? at(demo.opened.daysAgo, 6) : null,
        createdById: demo.by,
        createdAt: at(sent[0].sentDaysAgo!, 3),
      });
    }
    if (closed) {
      const { lost } = demo;
      log.push({
        ...entry,
        action: "status",
        changes: {
          status: ["SENT", lost ? "LOST" : "WON"],
          ...(lost ? { lostReason: [null, lost.reason], ...(lost.note ? { lostNote: [null, lost.note] } : {}) } : {}),
        },
        createdAt: at(closed.daysAgo, 5),
      });
    }
  });

  await db.$transaction([
    db.quotation.createMany({ data: quotations }),
    db.quotationVersion.createMany({ data: versions }),
    db.quotationItem.createMany({ data: lines }),
    db.customerItemRate.createMany({ data: [...rates.values()] }),
    db.publicLink.createMany({ data: links }),
    db.followUp.createMany({ data: followUps }),
    db.activityLog.createMany({ data: log }),
    db.documentSequence.createMany({
      data: Object.entries(used).map(([fy, count]) => ({ companyId, docType: "QUOTATION" as const, financialYear: fy, nextNumber: count + 1 })),
    }),
  ]);
  return quotations.length;
}
