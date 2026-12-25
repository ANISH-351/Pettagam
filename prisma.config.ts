import { defineConfig, env } from "prisma/config";

// Prisma 7 does not read .env by itself. Node can (no extra package needed).
// On a server that sets real environment variables there may be no .env file.
try {
  process.loadEnvFile();
} catch {
  // no .env file: use the environment as it is
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed/index.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
    // Only `prisma migrate dev` uses it; leave SHADOW_DATABASE_URL unset on servers.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL || undefined,
  },
});
