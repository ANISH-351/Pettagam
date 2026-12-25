import "server-only";
import { headers } from "next/headers";
import { prisma } from "../db";

// Login rate limit, stored in the database so it holds across several PM2 processes:
// after 5 failed tries for one login, or 20 from one IP address, logins pause for 15 minutes.
// Tries made while paused aren't recorded, so the pause always ends.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_LOGIN = 5;
const MAX_FAILURES_PER_IP = 20;

export type LoginGate = { allowed: true } | { allowed: false; retryAfterMinutes: number };

/**
 * The client's IP. Behind Nginx, `X-Real-IP` is set by Nginx itself (see README). Otherwise the
 * last `X-Forwarded-For` entry is the one our own proxy added. Locally there is none.
 */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 45);
  const forwarded = h.get("x-forwarded-for");
  const last = forwarded?.split(",").at(-1)?.trim();
  return last ? last.slice(0, 45) : null;
}

function minutesUntil(oldestFailure: Date, now: number): number {
  return Math.max(1, Math.ceil((oldestFailure.getTime() + WINDOW_MS - now) / 60_000));
}

export async function checkLoginAllowed(identifier: string, ip: string | null): Promise<LoginGate> {
  const now = Date.now();
  const since = new Date(now - WINDOW_MS);

  // Failures for this login since its last success (a success resets the count).
  const lastSuccess = await prisma.loginAttempt.findFirst({
    where: { identifier, success: true, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const failures = await prisma.loginAttempt.findMany({
    where: { identifier, success: false, createdAt: { gt: lastSuccess?.createdAt ?? since } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  if (failures.length >= MAX_FAILURES_PER_LOGIN) {
    const oldestThatCounts = failures[failures.length - MAX_FAILURES_PER_LOGIN].createdAt;
    return { allowed: false, retryAfterMinutes: minutesUntil(oldestThatCounts, now) };
  }

  if (ip) {
    const ipFailures = await prisma.loginAttempt.findMany({
      where: { ip, success: false, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    if (ipFailures.length >= MAX_FAILURES_PER_IP) {
      const oldestThatCounts = ipFailures[ipFailures.length - MAX_FAILURES_PER_IP].createdAt;
      return { allowed: false, retryAfterMinutes: minutesUntil(oldestThatCounts, now) };
    }
  }

  return { allowed: true };
}

export async function recordLoginAttempt(identifier: string, ip: string | null, success: boolean) {
  await prisma.loginAttempt.create({ data: { identifier, ip, success } });
  if (success) {
    // Keep the table small: attempts older than a day no longer matter.
    await prisma.loginAttempt.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
  }
}
