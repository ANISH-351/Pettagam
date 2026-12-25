import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionSecret,
  unsealSession,
  type SessionData,
} from "./session-seal";

// The session cookie holds only { userId, v, at }, encrypted and signed by iron-session.
// `v` must match user.sessionVersion: raising that number (password reset, deactivation,
// password change) logs the person out on every device at once.

export type { SessionData };

/** Secure cookies only work over https; APP_URL tells us how the app is reached. */
function secureCookiesWanted(): boolean {
  return (process.env.APP_URL ?? "").startsWith("https://");
}

function sessionOptions(): SessionOptions {
  return {
    cookieName: SESSION_COOKIE,
    password: sessionSecret(),
    ttl: SESSION_TTL_SECONDS,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: secureCookiesWanted(),
    },
  };
}

/** Reads the session without changing it (works in Server Components). */
export async function readSession(): Promise<SessionData | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  // Unsealing compares the cookie's age with the clock. cookies() can resolve during a prefetch
  // prerender (Partial Prefetching), so tell Next that request-time work follows.
  await io();
  return unsealSession(value);
}

/** Starts or renews the session. Only in Server Actions and Route Handlers. */
export async function writeSession(data: SessionData): Promise<void> {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions());
  session.userId = data.userId;
  session.v = data.v;
  session.at = data.at;
  await session.save();
}

/** Ends the session. Only in Server Actions and Route Handlers. */
export async function clearSession(): Promise<void> {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions());
  session.destroy();
}
