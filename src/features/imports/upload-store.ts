import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImportType } from "@/generated/prisma/enums";
import type { ColumnMatches } from "./match-columns";
import type { SheetRow } from "./read-file";

// Between "upload" and "import" the rows of the file wait in storage/imports/ (git-ignored), for at
// most 24 hours. The name is a random token, and the content says whose it is: another company or
// another user can't open it. After the import only the rows that were left out are kept, for the
// "Download problem rows" button.

const FOLDER = path.join(process.cwd(), "storage", "imports");
const KEEP_MS = 24 * 60 * 60 * 1000;

type Owner = { id: string; companyId: string };

export type Upload = {
  companyId: string;
  userId: string;
  type: ImportType;
  fileName: string;
  /** Excel's row number of the headings. */
  headerRow: number;
  headers: string[];
  rows: SheetRow[];
  matches: ColumnMatches;
  updateExisting: boolean;
  /** What to use for an empty cell, by field ("unit" → "PCS"); "" = leave the row out. */
  defaults: Record<string, string>;
};

export type ProblemRows = {
  companyId: string;
  type: ImportType;
  fileName: string;
  headers: string[];
  rows: { cells: string[]; problem: string }[];
};

const TOKEN = /^[0-9a-f]{32}$/;
export const isUploadToken = (text: string) => TOKEN.test(text);
const isRecordId = (text: string) => /^[a-z0-9-]{8,64}$/i.test(text);

const uploadPath = (token: string) => path.join(FOLDER, `${token}.json`);
const problemsPath = (batchId: string) => path.join(FOLDER, `problems-${batchId}.json`);

async function write(file: string, content: unknown) {
  await mkdir(FOLDER, { recursive: true, mode: 0o700 });
  // Written beside it and renamed, so a reader never sees half a file.
  const temporary = `${file}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(temporary, JSON.stringify(content), { mode: 0o600 });
  await rename(temporary, file);
}

/** The file's content, or null when it is gone, too old or unreadable. */
async function read<T>(file: string): Promise<T | null> {
  try {
    if (Date.now() - (await stat(file)).mtimeMs > KEEP_MS) return null;
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Deletes everything older than 24 hours. Runs with every upload. */
async function cleanUp() {
  const names = await readdir(FOLDER).catch(() => [] as string[]);
  await Promise.all(
    names.map(async (name) => {
      const file = path.join(FOLDER, name);
      const age = await stat(file).then((info) => Date.now() - info.mtimeMs, () => 0);
      if (age > KEEP_MS) await rm(file, { force: true });
    }),
  );
}

export async function saveUpload(upload: Upload): Promise<string> {
  await cleanUp();
  const token = randomBytes(16).toString("hex");
  await write(uploadPath(token), upload);
  return token;
}

/** The user's own upload; `type` null = any kind (then check the permission of that kind). */
export async function loadUpload(token: string, type: ImportType | null, owner: Owner): Promise<Upload | null> {
  if (!isUploadToken(token)) return null;
  const upload = await read<Upload>(uploadPath(token));
  const mine = upload?.companyId === owner.companyId && upload.userId === owner.id && (type === null || upload.type === type);
  return mine ? upload : null;
}

export async function updateUpload(token: string, upload: Upload): Promise<void> {
  if (isUploadToken(token)) await write(uploadPath(token), upload);
}

/**
 * Takes the upload away so that a double tap on "Import" can't run it twice: only one caller gets
 * true. `releaseUpload` puts it back when the import fails, `removeUpload` ends it.
 */
export async function claimUpload(token: string): Promise<boolean> {
  if (!isUploadToken(token)) return false;
  return rename(uploadPath(token), `${uploadPath(token)}.busy`).then(() => true, () => false);
}

export async function releaseUpload(token: string): Promise<void> {
  if (isUploadToken(token)) await rename(`${uploadPath(token)}.busy`, uploadPath(token)).catch(() => undefined);
}

export async function removeUpload(token: string): Promise<void> {
  if (isUploadToken(token)) await rm(`${uploadPath(token)}.busy`, { force: true });
}

export async function saveProblemRows(batchId: string, problems: ProblemRows): Promise<void> {
  await write(problemsPath(batchId), problems);
}

export async function loadProblemRows(batchId: string, companyId: string): Promise<ProblemRows | null> {
  if (!isRecordId(batchId)) return null;
  const problems = await read<ProblemRows>(problemsPath(batchId));
  return problems?.companyId === companyId ? problems : null;
}
