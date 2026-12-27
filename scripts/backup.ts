// Saves the whole database in one compressed file (plans/12-demo-pwa-backups.md, defaults 13 to 15).
//
//   npm run backup
//
// The files are in ~/pettagam-backups, or in BACKUP_DIR from .env. Kept are the last 14 days, and the first one of
// each month for a year. Older ones are deleted only after the new one was written and read again.
// Every night: see "Backups" in the README.

import { rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { formatDateTime } from "../src/lib/dates";
import { backupFolder, listFolder, makeBackup, sizeText } from "./lib/backup";
import { tooOld } from "./lib/backup-files";

try {
  process.loadEnvFile();
} catch {
  // no .env file: use the environment as it is
}

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const folder = backupFolder();
  const { file, bytes, contents } = await makeBackup(folder);
  console.log(`Backup saved: ${file} (${sizeText(bytes)})`);
  for (const { name, customers, invoices } of contents.companies) console.log(`  ${name}: ${customers} customers, ${invoices} invoices`);

  const names = listFolder(folder);
  const old = tooOld(names);
  // What an interrupted backup left behind, for example when the server was switched off.
  const pieces = names.filter((name) => /^pettagam-.*\.sql\.gz\.part$/.test(name) && Date.now() - statSync(join(folder, name)).mtimeMs > DAY);
  for (const name of [...old, ...pieces]) rmSync(join(folder, name));
  if (old.length > 0) console.log(`Deleted ${old.length} old backup${old.length === 1 ? "" : "s"}.`);
}

main().catch((error: unknown) => {
  console.error(`${formatDateTime(new Date())} BACKUP FAILED: ${error instanceof Error ? error.message : String(error)}`);
  console.error("No older backup was deleted.");
  process.exitCode = 1;
});
