import { unsealData } from "iron-session";

// Cookie name, lifetime and decryption, shared by session.ts and proxy.ts
// (proxy.ts can't use next/headers' cookies(), so this file doesn't import it).

export type SessionData = {
  userId: string;
  v: number; // user.sessionVersion when the session was made
  at: number; // login time (ms), for reference
};

export const SESSION_COOKIE = "pettagam_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days, so staff on phones stay logged in

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long (see .env.example).");
  }
  return secret;
}

/** Null for a missing, expired or tampered cookie. */
export async function unsealSession(value: string): Promise<SessionData | null> {
  try {
    const data = await unsealData<Partial<SessionData>>(value, {
      password: sessionSecret(),
      ttl: SESSION_TTL_SECONDS,
    });
    return typeof data.userId === "string" && typeof data.v === "number"
      ? { userId: data.userId, v: data.v, at: data.at ?? 0 }
      : null;
  } catch {
    return null;
  }
}
