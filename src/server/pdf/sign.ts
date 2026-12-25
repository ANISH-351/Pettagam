import { createHmac, timingSafeEqual } from "node:crypto";
import type { Language } from "@/generated/prisma/enums";
import { languageOf } from "@/i18n/config";
import { sessionSecret } from "@/server/auth/session-seal";

// The PDF maker opens a page of this app (/print/…) that has no login. Its address is signed with the
// server's secret and works for one minute, so nobody else can open it or change what it shows.

export const PRINT_SECONDS = 60;

/** `part` is the version of a quotation, or how many copies of an invoice. A statement has the id of its customer. */
export type PrintJob = { kind: "quotation" | "invoice" | "statement"; id: string; companyId: string; part: number; language: Language };

function signature({ kind, id, companyId, part, language }: PrintJob, until: number): string {
  return createHmac("sha256", sessionSecret())
    .update(`print:${kind}:${companyId}:${id}:${part}:${language}:${until}`)
    .digest("base64url");
}

/** Path and query of the page to print. */
export function printPath(job: PrintJob, now: Date = new Date()): string {
  const until = Math.floor(now.getTime() / 1000) + PRINT_SECONDS;
  const query = new URLSearchParams({
    company: job.companyId,
    v: String(job.part),
    lang: job.language,
    until: String(until),
    sig: signature(job, until),
  });
  return `/print/${job.kind}/${encodeURIComponent(job.id)}?${query}`;
}

type Query = Record<string, string | string[] | undefined>;

/** What a signed address asks for; null when it is wrong, changed or too old. */
export function readPrintJob(kind: PrintJob["kind"], id: string, query: Query, now: Date = new Date()): PrintJob | null {
  const { company, v, lang, until, sig } = query;
  if (typeof company !== "string" || typeof sig !== "string") return null;
  const job: PrintJob = { kind, id, companyId: company, part: Number(v), language: languageOf(lang) };
  const expected = Buffer.from(signature(job, Number(until)));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Number(until) * 1000 >= now.getTime() ? job : null;
}
