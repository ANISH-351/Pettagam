import { APP_TIME_ZONE, formatDateTime } from "../../src/lib/dates";

// Names of the backup files, and which old ones go. Everything here works on names only, so that it can be tested.

const NAME = /^pettagam-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})\.sql\.gz$/;

/** pettagam-2026-12-26-013000.sql.gz: Indian time, so the names sort by age. */
export function backupName(now = new Date()): string {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: APP_TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return `pettagam-${part.year}-${part.month}-${part.day}-${part.hour}${part.minute}${part.second}.sql.gz`;
}

export const isBackup = (name: string): boolean => NAME.test(name);

/** "26-12-2026 01:30 AM": when a backup was made, from its name. */
export function madeAt(name: string): string {
  const [, day, hours, minutes, seconds] = NAME.exec(name) ?? [];
  return day ? formatDateTime(new Date(`${day}T${hours}:${minutes}:${seconds}+05:30`)) : name;
}

/** This many days are kept in full. Days without a backup don't count: after a break nothing vanishes at once. */
export const DAYS_KEPT = 14;
/** And the first backup of this many months. */
export const MONTHS_KEPT = 12;

/** The backups that can go, once a newer one is safe. Files with any other name are never among them. */
export function tooOld(names: readonly string[]): string[] {
  const all = names.filter(isBackup).sort();
  const dayOf = (name: string) => name.slice(9, 19);
  const monthOf = (name: string) => name.slice(9, 16);
  const days = new Set([...new Set(all.map(dayOf))].slice(-DAYS_KEPT));
  const months = new Set([...new Set(all.map(monthOf))].slice(-MONTHS_KEPT));
  const firstOfMonth = new Set([...months].map((month) => all.find((name) => monthOf(name) === month)));
  return all.filter((name) => !days.has(dayOf(name)) && !firstOfMonth.has(name));
}
