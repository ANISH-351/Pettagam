// Brings back a backup made with `npm run backup` (plans/12-demo-pwa-backups.md, default 16).
//
//   npm run restore                 shows the backups and asks which one
//   npm run restore -- <file>       that one
//
// It sets back EVERYTHING in the database, for all companies on this server. What is there now is saved first.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { createInterface, type Interface } from "node:readline/promises";
import { formatDateTime } from "../src/lib/dates";
import { backupFolder, checkBackup, listFolder, loadBackup, makeBackup, readContents, type Contents } from "./lib/backup";
import { isBackup, madeAt } from "./lib/backup-files";
import { askMariadb } from "./lib/mariadb";

try {
  process.loadEnvFile();
} catch {
  // no .env file: use the environment as it is
}

const PROJECT = resolve(import.meta.dirname, "..");
/** Nothing went wrong: the person changed their mind, or something has to be done first. */
class Stop extends Error {}

function show(contents: Contents) {
  if (contents.companies.length === 0) console.log("  no company yet");
  for (const { name, customers, quotations, orders, invoices, payments, lastEntry } of contents.companies) {
    console.log(`  ${name}: ${customers} customers, ${quotations} quotations, ${orders} orders, ${invoices} invoices, ${payments} payments`);
    if (lastEntry) console.log(`    last entry ${formatDateTime(new Date(lastEntry))}`);
  }
}

async function main() {
  const folder = backupFolder();
  // Opened with the first question: what is typed before it would be lost.
  let rl: Interface | undefined;
  const ask = async (question: string) => {
    const line = (rl ??= createInterface({ input, output }));
    const ended = new Promise<never>((_, reject) => line.once("close", () => reject(new Stop("\nNothing changed."))));
    return (await Promise.race([line.question(question), ended])).trim();
  };

  try {
    let file = process.argv[2] ? resolve(process.argv[2]) : null;
    if (!file) {
      const names = listFolder(folder).filter(isBackup).sort().reverse();
      if (names.length === 0) throw new Stop(`There are no backups in ${folder}.`);
      console.log(`Backups in ${folder}:\n`);
      names.forEach((name, i) => console.log(`  ${String(i + 1).padStart(2)}  ${madeAt(name)}`));
      const wanted = names[Number(await ask("\nWhich one? Type its number: ")) - 1];
      if (!wanted) throw new Stop("There is no such number. Nothing changed.");
      file = join(folder, wanted);
    }
    if (!existsSync(file)) throw new Stop(`There is no file ${file}. Nothing changed.`);

    const contents = await checkBackup(file);
    if (contents.migration && !existsSync(join(PROJECT, "prisma/migrations", contents.migration))) {
      throw new Stop("This backup is from a newer version of the app. Update the app first. Nothing changed.");
    }
    const now = await readContents();
    if (now && (await askMariadb("SELECT COUNT(*) FROM information_schema.processlist WHERE db = DATABASE() AND id <> CONNECTION_ID()")) !== "0") {
      throw new Stop("The app is still running, and people could be writing. Stop it first (on the server: pm2 stop pettagam). Nothing changed.");
    }

    console.log(`\nIn the backup from ${madeAt(basename(file))}:`);
    show(contents);
    console.log("\nIn the database now:");
    if (now) show(now);
    else console.log("  nothing, it is empty");
    console.log("\nEverything in the database is replaced by the backup, for ALL companies. What was entered after it is gone.");
    if ((await ask("Type yes to go on: ")).toLowerCase() !== "yes") throw new Stop("Nothing changed.");

    const before = now && (await makeBackup(folder)).file;
    if (before) console.log(`\nThe state of now is saved in ${before}`);
    try {
      await loadBackup(file);
      // An older backup gets what newer versions of the app added.
      execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: PROJECT, stdio: "pipe" });
    } catch (error) {
      const why = (error as { stderr?: Buffer }).stderr?.toString().trim() || (error instanceof Error ? error.message : String(error));
      if (!before) throw new Error(why);
      console.error(`Bringing it back failed: ${why}\nPutting back the state of now …`);
      await loadBackup(before);
      throw new Stop("The database is again as it was.");
    }
    const after = await readContents();
    console.log("\nDone. In the database now:");
    if (after) show(after);
    console.log("\nStart the app again (on the server: pm2 start pettagam).");
  } finally {
    rl?.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Stop ? error.message : `RESTORE FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
