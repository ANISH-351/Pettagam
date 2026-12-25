import "server-only";

// For routes that take a plain form (a new tab that goes on to WhatsApp or a PDF).

/** Server Actions check this by themselves; a route has to. Another site can't act for the user. */
export function fromThisSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

export const goTo = (address: string) => new Response(null, { status: 303, headers: { Location: address } });
