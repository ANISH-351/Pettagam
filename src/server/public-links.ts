import "server-only";
import { createHmac } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Language } from "@/generated/prisma/enums";
import { sessionSecret } from "./auth/session-seal";
import { prisma } from "./db";
import type { ScopedDb, ScopedTx } from "./tenant";

// The links buyers open without a login: /p/<token>. One per document and language. That of a quotation
// always shows the newest version that was sent (plans/06-quotations.md, Q2), so sending again reuses it.
//
// The token can't be guessed: it is a keyed hash (HMAC-SHA256) made with the server's secret. That
// way the message with the link can be shown before anything is saved. The link itself works only once
// its row is in the database, which happens when the document is sent. After "Switch off link" the
// count of old links changes, so the next one is a new address.
//
// The link in a reminder shows everything a customer owes (plans/09-payments.md, default 21). It ends
// 30 days after the last reminder; the next reminder makes the same address work again.

const STATEMENT_DAYS = 30;

export function publicUrl(token: string): string {
  return `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "")}/p/${token}`;
}

/** What a link is about. */
export type LinkSubject = {
  /** `statement`: all open bills of a customer, whose id it has. */
  kind: "quotation" | "invoice" | "statement";
  id: string;
};

function linkToken({ kind, id }: LinkSubject, language: Language, switchedOff: number): string {
  return createHmac("sha256", sessionSecret())
    .update(`public-link:${kind}:${id}:${language}:${switchedOff}`)
    .digest("base64url");
}

export type DocumentLinks = Record<Language, { url: string; live: boolean }> & {
  /** How often the buyer opened any of them, also those switched off since. */
  views: number;
  lastViewedAt: Date | null;
  /** There was a link at least once, even if it is switched off now. */
  sent: boolean;
  /** When the last of them ends or ended; null = switched off, or it has no end. */
  until: Date | null;
};

function linksOf({ kind, id }: LinkSubject): Prisma.PublicLinkWhereInput {
  switch (kind) {
    case "quotation":
      return { type: "QUOTATION", quotationVersion: { quotationId: id } };
    case "invoice":
      return { type: "INVOICE", invoiceId: id };
    case "statement":
      return { type: "STATEMENT", customerId: id };
  }
}

const rowSelect = {
  token: true,
  language: true,
  revokedAt: true,
  expiresAt: true,
  viewCount: true,
  lastViewedAt: true,
} satisfies Prisma.PublicLinkSelect;
type LinkRow = Prisma.PublicLinkGetPayload<{ select: typeof rowSelect }>;

const hasEnded = ({ expiresAt }: { expiresAt: Date | null }) => expiresAt !== null && expiresAt < new Date();

export async function documentLinks(db: ScopedDb | ScopedTx, subject: LinkSubject): Promise<DocumentLinks> {
  return linksFrom(subject, await db.publicLink.findMany({ where: linksOf(subject), select: rowSelect }));
}

/** The links with all open bills, for several customers at once. */
export async function statementLinks(db: ScopedDb, customerIds: string[]): Promise<Map<string, DocumentLinks>> {
  const rows = await db.publicLink.findMany({
    where: { type: "STATEMENT", customerId: { in: customerIds } },
    select: { ...rowSelect, customerId: true },
  });
  return new Map(customerIds.map((id) => [id, linksFrom({ kind: "statement", id }, rows.filter((row) => row.customerId === id))]));
}

function linksFrom(subject: LinkSubject, rows: LinkRow[]): DocumentLinks {
  const linkIn = (language: Language) => {
    const own = rows.filter((row) => row.language === language);
    const current = own.find((row) => !row.revokedAt);
    return {
      url: publicUrl(current?.token ?? linkToken(subject, language, own.length)),
      live: current !== undefined && !hasEnded(current),
    };
  };
  const latest = (dates: (Date | null)[]) => {
    const times = dates.flatMap((date) => (date ? [date.getTime()] : []));
    return times.length > 0 ? new Date(Math.max(...times)) : null;
  };
  return {
    EN: linkIn("EN"),
    TA: linkIn("TA"),
    views: rows.reduce((sum, row) => sum + row.viewCount, 0),
    lastViewedAt: latest(rows.map((row) => row.lastViewedAt)),
    sent: rows.length > 0,
    until: latest(rows.map((row) => (row.revokedAt ? null : row.expiresAt))),
  };
}

/** Makes the link of this language work, if it doesn't yet. Part of sending. */
export async function openLink(
  tx: ScopedTx,
  subject: LinkSubject,
  input: { companyId: string; userId: string; language: Language; quotationVersionId?: string },
): Promise<void> {
  const own = await tx.publicLink.findMany({
    where: { ...linksOf(subject), language: input.language },
    select: { id: true, revokedAt: true },
  });
  const expiresAt = subject.kind === "statement" ? new Date(Date.now() + STATEMENT_DAYS * 86_400_000) : null;
  const current = own.find((row) => !row.revokedAt);
  if (current) {
    if (expiresAt) await tx.publicLink.updateMany({ where: { id: current.id }, data: { expiresAt } });
    return;
  }
  await tx.publicLink.createMany({
    data: [
      {
        companyId: input.companyId,
        token: linkToken(subject, input.language, own.length),
        ...(subject.kind === "quotation"
          ? { type: "QUOTATION" as const, quotationVersionId: input.quotationVersionId }
          : subject.kind === "invoice"
            ? { type: "INVOICE" as const, invoiceId: subject.id }
            : { type: "STATEMENT" as const, customerId: subject.id }),
        language: input.language,
        expiresAt,
        createdById: input.userId,
      },
    ],
    skipDuplicates: true, // two people sending at the same moment make the same link
  });
}

/** Returns how many were working. */
export async function closeLinks(tx: ScopedTx, subject: LinkSubject): Promise<number> {
  const { count } = await tx.publicLink.updateMany({
    where: { ...linksOf(subject), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count;
}

// ── For the buyer ──
// There is no login here, so these use the raw client. The token is the only key: everything shown is
// read from the document it belongs to.

const TOKEN = /^[\w-]{43}$/;

export type OpenLink = { id: string; companyId: string; language: Language; subject: LinkSubject };

/** What a working link is about, or null. */
export async function findLink(token: string): Promise<OpenLink | null> {
  if (!TOKEN.test(token)) return null;
  const link = await prisma.publicLink.findUnique({
    where: { token },
    select: {
      id: true,
      companyId: true,
      type: true,
      language: true,
      revokedAt: true,
      expiresAt: true,
      invoiceId: true,
      customerId: true,
      quotationVersion: { select: { quotationId: true } },
    },
  });
  if (!link || link.revokedAt || hasEnded(link)) return null;
  const { id, companyId, language } = link;
  if (link.type === "QUOTATION" && link.quotationVersion) {
    return { id, companyId, language, subject: { kind: "quotation", id: link.quotationVersion.quotationId } };
  }
  if (link.type === "INVOICE" && link.invoiceId) {
    return { id, companyId, language, subject: { kind: "invoice", id: link.invoiceId } };
  }
  if (link.type === "STATEMENT" && link.customerId) {
    return { id, companyId, language, subject: { kind: "statement", id: link.customerId } };
  }
  return null;
}

export async function countVisit(linkId: string): Promise<void> {
  await prisma.publicLink.updateMany({
    where: { id: linkId, revokedAt: null },
    data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
  });
}
