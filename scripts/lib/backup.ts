import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import { createPrismaClient } from "../../src/server/prisma-client";
import { backupName } from "./backup-files";
import { askMariadb, startMariadb } from "./mariadb";

// Writes, checks and reads backup files. A backup is what `mariadb-dump` writes, compressed, with one more line at
// the end that says what is in it. That line is also the proof that the file is complete.

const PROJECT = resolve(import.meta.dirname, "../..");
const LAST_LINE = "-- Pettagam backup ";
const DUMP_COMPLETE = "-- Dump completed";

export type Contents = {
  /** The newest step of the database's structure (prisma/migrations). */
  migration: string | null;
  companies: { name: string; customers: number; quotations: number; orders: number; invoices: number; payments: number; lastEntry: string | null }[];
};

/** Where the backups are: BACKUP_DIR in .env, or pettagam-backups in the home folder. Only we can look inside. */
export function backupFolder(): string {
  const folder = resolve(process.env.BACKUP_DIR?.trim() || join(homedir(), "pettagam-backups"));
  if (!relative(PROJECT, folder).startsWith("..")) {
    throw new Error("BACKUP_DIR must be outside the project folder: an update or Git must never get at the backups.");
  }
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  return folder;
}

export const listFolder = (folder: string): string[] => readdirSync(folder);

/** What the database holds now; null when it is still empty. */
export async function readContents(): Promise<Contents | null> {
  const tables = await askMariadb("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'Company'");
  if (tables === "0") return null;
  const migration = await askMariadb("SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name DESC LIMIT 1").catch(() => "");
  const db = createPrismaClient();
  try {
    const companies = await db.company.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { customers: true, quotations: true, orders: true, invoices: true, payments: true } },
      },
    });
    const last = await db.activityLog.groupBy({ by: ["companyId"], _max: { createdAt: true } });
    return {
      migration: migration || null,
      companies: companies.map(({ id, name, _count }) => ({
        name,
        ..._count,
        lastEntry: last.find((row) => row.companyId === id)?._max.createdAt?.toISOString() ?? null,
      })),
    };
  } finally {
    await db.$disconnect();
  }
}

/** Passes everything on and remembers the last piece of it. */
function rememberEnd() {
  let end = Buffer.alloc(0);
  const stream = new Transform({
    transform(chunk: Buffer, _encoding, next) {
      end = Buffer.concat([end, chunk]).subarray(-64 * 1024);
      next(null, chunk);
    },
  });
  return { stream, end: () => end.toString("utf8") };
}

/**
 * One consistent copy of the whole database, while people go on working. It gets its name only once it is complete
 * and could be read again.
 */
export async function makeBackup(folder: string): Promise<{ file: string; bytes: number; contents: Contents }> {
  const contents = await readContents();
  if (!contents) throw new Error("The database is still empty: there is nothing to back up.");
  const file = join(folder, backupName());
  const unfinished = `${file}.part`;
  if (existsSync(file)) throw new Error("There is already a backup from this second. Try again.");
  try {
    const { child, done } = startMariadb("mariadb-dump", ["--single-transaction", "--quick", "--hex-blob", "--skip-lock-tables"]);
    child.stdin.end();
    const dump = rememberEnd();
    const zip = createGzip();
    const written = pipeline(child.stdout, dump.stream, async function* (source: AsyncIterable<Buffer>) {
      yield* source;
      await done; // a dump that stopped halfway gets no last line
      if (!dump.end().includes(DUMP_COMPLETE)) throw new Error("mariadb-dump stopped before it was finished.");
      yield Buffer.from(`${LAST_LINE}${JSON.stringify(contents)}\n`);
    }, zip, createWriteStream(unfinished, { flags: "wx", mode: 0o600, flush: true }));
    await Promise.all([written, done]);
    await checkBackup(unfinished);
    renameSync(unfinished, file);
  } catch (error) {
    rmSync(unfinished, { force: true });
    throw error;
  }
  return { file, bytes: statSync(file).size, contents };
}

/** Reads the whole file once, and says what is in it. Throws when it isn't complete or isn't one of ours. */
export async function checkBackup(file: string): Promise<Contents> {
  const text = rememberEnd();
  try {
    await pipeline(createReadStream(file), createGunzip(), text.stream, async (source: AsyncIterable<Buffer>) => {
      for await (const chunk of source) void chunk;
    });
  } catch (error) {
    throw new Error(`This file is damaged or isn't a backup (${error instanceof Error ? error.message : String(error)}).`);
  }
  const line = text.end().trimEnd().split("\n").at(-1) ?? "";
  if (!line.startsWith(LAST_LINE)) throw new Error("This file isn't a complete backup of Pettagam: its last line is missing.");
  return JSON.parse(line.slice(LAST_LINE.length)) as Contents;
}

/** Puts a backup into the database in place of everything that is there now. */
export async function loadBackup(file: string): Promise<void> {
  const tables = await askMariadb("SELECT CONCAT('`', table_name, '`') FROM information_schema.tables WHERE table_schema = DATABASE()");
  if (tables) await askMariadb(`SET FOREIGN_KEY_CHECKS = 0; DROP TABLE ${tables.split("\n").join(", ")};`);
  const { child, done } = startMariadb("mariadb", []);
  child.stdout.resume();
  // When it stops early, its own words say more than "write EPIPE".
  await pipeline(createReadStream(file), createGunzip(), child.stdin).catch(async (error: unknown) => {
    await done;
    throw error;
  });
  await done;
}

export const sizeText = (bytes: number): string =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
