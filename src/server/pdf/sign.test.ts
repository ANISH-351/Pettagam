import { beforeAll, describe, expect, it } from "vitest";
import { printPath, readPrintJob, type PrintJob } from "./sign";

const job: PrintJob = { kind: "quotation", id: "q1", companyId: "c1", part: 2, language: "TA" };
const now = new Date("2026-12-25T10:00:00Z");
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

function opened(path: string, change: Record<string, string> = {}) {
  const url = new URL(path, "http://localhost");
  return { id: url.pathname.split("/").pop()!, query: { ...Object.fromEntries(url.searchParams), ...change } };
}

beforeAll(() => {
  process.env.SESSION_SECRET = "a-secret-only-for-this-test-0123456789";
});

describe("the address of a page to print", () => {
  it("gives back what was signed, for one minute", () => {
    const { id, query } = opened(printPath(job, now));
    expect(readPrintJob("quotation", id, query, now)).toEqual(job);
    expect(readPrintJob("quotation", id, query, later(60))).toEqual(job);
    expect(readPrintJob("quotation", id, query, later(61))).toBeNull();
  });

  it("can't be changed into another document, version, language, company or a longer time", () => {
    const { query } = opened(printPath(job, now));
    expect(readPrintJob("quotation", "q2", query, now)).toBeNull();
    expect(readPrintJob("invoice", "q1", query, now)).toBeNull();
    for (const change of [{ v: "1" }, { lang: "EN" }, { company: "c2" }, { until: "9999999999" }, { sig: "x" }, { sig: "" }]) {
      expect(readPrintJob("quotation", "q1", { ...query, ...change }, now)).toBeNull();
    }
    expect(readPrintJob("quotation", "q1", {}, now)).toBeNull();
    expect(readPrintJob("quotation", "q1", { ...query, sig: [query.sig, query.sig] }, now)).toBeNull();
  });
});
