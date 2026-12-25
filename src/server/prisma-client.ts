import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

// Shared by the app (src/server/db.ts) and the command-line scripts (seed, company:create).
// It must not import "server-only", because the scripts run in plain Node.

/** Turns DATABASE_URL (mysql://user:password@host:port/db) into MariaDB driver settings. */
export function mariadbConfigFromUrl(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "mysql:" && parsed.protocol !== "mariadb:") {
    throw new Error("DATABASE_URL must start with mysql:// (see .env.example)");
  }
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    connectionLimit: 10,
  };
}

export function createPrismaClient(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  return new PrismaClient({ adapter: new PrismaMariaDb(mariadbConfigFromUrl(url)) });
}

export type RawPrismaClient = ReturnType<typeof createPrismaClient>;
