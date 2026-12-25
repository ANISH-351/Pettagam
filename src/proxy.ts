import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, unsealSession } from "@/server/auth/session-seal";

// A fast first check only: without a valid session cookie, pages send you to /login.
// The real check (user still active, session not revoked, role allows it) runs on the server
// for every page and every action.

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // /p/… are the buyers' links; /print/… opens only with a signed address (src/server/pdf/sign.ts).
  if (pathname === "/login" || pathname.startsWith("/p/") || pathname.startsWith("/print/")) return NextResponse.next();

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (cookie && (await unsealSession(cookie))) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except API routes, Next's own files and files with an extension (icons, fonts …).
  matcher: ["/((?!api/|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
