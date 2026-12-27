import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mariadbConfigFromUrl } from "../../src/server/prisma-client";

// Runs MariaDB's own programs with the login from DATABASE_URL. The password goes to them in a file only we can
// read: on the command line everybody on the server could see it.

const quoted = (value: string) => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** The [client] part of a settings file, for a login as in DATABASE_URL. */
export function clientSettings(url: string): string {
  const { host, port, user, password } = mariadbConfigFromUrl(url);
  return ["[client]", `host=${quoted(host)}`, `port=${port}`, "protocol=tcp", `user=${quoted(user)}`, `password=${quoted(password)}`, ""].join("\n");
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Is there an .env file in this folder?");
  return url;
}

/**
 * Starts `mariadb` or `mariadb-dump` on the database. `done` resolves once it has ended well, and otherwise rejects
 * with what it said.
 */
export function startMariadb(program: "mariadb" | "mariadb-dump", options: string[]) {
  const url = databaseUrl();
  const folder = mkdtempSync(join(tmpdir(), "pettagam-")); // only for us (0700)
  const settings = join(folder, "client.cnf");
  const tidy = () => rmSync(folder, { recursive: true, force: true });
  try {
    writeFileSync(settings, clientSettings(url), { mode: 0o600 });
  } catch (error) {
    tidy();
    throw error;
  }
  const child = spawn(program, [`--defaults-file=${settings}`, "--default-character-set=utf8mb4", ...options, mariadbConfigFromUrl(url).database], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let said = "";
  child.stderr.setEncoding("utf8").on("data", (text: string) => (said = (said + text).slice(-2000)));
  const done = new Promise<void>((resolve, reject) => {
    child.on("error", (error: NodeJS.ErrnoException) =>
      reject(error.code === "ENOENT" ? new Error(`${program} isn't installed on this computer (package mariadb-client).`) : error),
    );
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(said.trim() || `${program} ended with code ${code}.`))));
  }).finally(tidy);
  done.catch(() => undefined); // whoever waits for it gets the error
  return { child, done };
}

/** One question to the database; the answer as text, one line for each row. */
export async function askMariadb(sql: string): Promise<string> {
  const { child, done } = startMariadb("mariadb", ["--batch", "--skip-column-names"]);
  let answer = "";
  child.stdout.setEncoding("utf8").on("data", (text: string) => (answer += text));
  child.stdin.on("error", () => undefined); // it says why in `done`
  child.stdin.end(sql);
  await done;
  return answer.trim();
}
