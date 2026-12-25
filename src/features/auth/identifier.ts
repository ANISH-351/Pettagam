import { z } from "zod";
import { normalizeIndianMobile } from "@/lib/phone";

/**
 * People log in with a mobile number or an email. Returns "+919876543210" for a mobile number,
 * a lower-cased email, or null for anything else.
 */
export function normalizeLoginIdentifier(input: string): string | null {
  const value = input.trim();
  if (value.includes("@")) {
    const email = value.toLowerCase();
    return z.email().safeParse(email).success ? email : null;
  }
  return normalizeIndianMobile(value);
}

/** Only same-site paths, never "//evil.example" or back to /login. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next === "/login" || next.startsWith("/login?")) return "/";
  return next;
}
