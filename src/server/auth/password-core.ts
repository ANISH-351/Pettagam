import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

// Password hashing and temporary passwords, shared by the app (password.ts) and the
// command-line scripts (seed, company:create). No "server-only" here: the scripts run in plain Node.

export const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

// Easy to read aloud and type on a phone: no 0/o, 1/l/i.
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";

/** A temporary password like "kmrt-4829": 8 characters plus a dash, shown once to the owner. */
export function generateTempPassword(): string {
  const pick = (set: string, n: number) =>
    Array.from({ length: n }, () => set[randomInt(set.length)]).join("");
  return `${pick(LETTERS, 4)}-${pick(DIGITS, 4)}`;
}
