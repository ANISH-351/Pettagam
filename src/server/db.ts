import "server-only";
import { createPrismaClient, type RawPrismaClient } from "./prisma-client";

// The raw client sees every company's rows. Only the auth code, tenant.ts and the activity
// screen's user lookup use it directly; everything else goes through getDb() (company-scoped).

const globalForPrisma = globalThis as unknown as { prisma?: RawPrismaClient };

export const prisma: RawPrismaClient = globalForPrisma.prisma ?? createPrismaClient();

// Next's dev server reloads modules on every change; reuse one client so connections don't pile up.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
