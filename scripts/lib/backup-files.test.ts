import { describe, expect, it } from "vitest";
import { backupName, isBackup, madeAt, tooOld } from "./backup-files";

const DAY = 24 * 60 * 60 * 1000;
/** One every night at 1:30, for so many days up to 26-12-2026. */
const nights = (count: number, last = "2026-12-25T20:00:00Z") =>
  Array.from({ length: count }, (_, i) => backupName(new Date(Date.parse(last) - (count - 1 - i) * DAY)));

describe("the name of a backup", () => {
  it("has the Indian time", () => {
    expect(backupName(new Date("2026-12-25T20:00:00Z"))).toBe("pettagam-2026-12-26-013000.sql.gz");
    expect(backupName(new Date("2026-12-31T18:30:05Z"))).toBe("pettagam-2027-01-01-000005.sql.gz");
  });
  it("tells when it was made", () => {
    expect(madeAt("pettagam-2026-12-26-013000.sql.gz")).toBe("26-12-2026 01:30 AM");
    expect(madeAt("copy.sql.gz")).toBe("copy.sql.gz");
  });
  it("is told apart from other files", () => {
    for (const name of ["pettagam-2026-12-26-013000.sql.gz.part", "pettagam.sql.gz", "notes.txt", "x-pettagam-2026-12-26-013000.sql.gz"]) {
      expect(isBackup(name)).toBe(false);
    }
  });
});

describe("which old backups go", () => {
  it("none in the first 14 days", () => {
    expect(tooOld(nights(14))).toEqual([]);
  });
  it("after that all but the first of the month", () => {
    // 13 December is the 14th day from the end; 27 November is the first one there is of November.
    const names = nights(30);
    const left = names.filter((name) => !tooOld(names).includes(name));
    expect(left.map((name) => name.slice(9, 19))).toEqual([
      "2026-11-27",
      "2026-12-01",
      ...Array.from({ length: 14 }, (_, i) => `2026-12-${13 + i}`),
    ]);
  });
  it("leaves 14 days and 12 months after two years, also when it runs every night", () => {
    let kept: string[] = [];
    for (const name of nights(730)) {
      kept.push(name);
      const gone = new Set(tooOld(kept));
      kept = kept.filter((one) => !gone.has(one));
    }
    const early = kept.slice(0, -14).map((name) => name.slice(9, 19));
    expect(early).toEqual(["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]);
    expect(kept).toHaveLength(26);
  });
  it("keeps every backup of a day, such as the one before an update", () => {
    const twice = [...nights(14), "pettagam-2026-12-26-180000.sql.gz"];
    expect(tooOld(twice)).toEqual([]);
  });
  it("counts days with a backup: after a break of a month nothing vanishes at once", () => {
    const names = [...nights(13, "2026-10-20T20:00:00Z"), ...nights(1)];
    expect(tooOld(names)).toEqual([]);
  });
  it("never touches another file", () => {
    const others = ["notes.txt", "pettagam-old.sql.gz", "pettagam-2020-01-01-013000.sql.gz.part"];
    expect(tooOld([...others, ...nights(40)]).filter((name) => others.includes(name))).toEqual([]);
  });
});
