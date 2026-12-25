import { prisma } from "@/server/db";
import { findLink } from "@/server/public-links";

/** The company's logo on the buyer's page. */
export async function GET(_request: Request, { params }: RouteContext<"/p/[token]/logo">) {
  const link = await findLink((await params).token);
  const logo = link && (await prisma.companyLogo.findUnique({ where: { companyId: link.companyId } }));
  if (!logo) return new Response(null, { status: 404 });
  return new Response(Buffer.from(logo.data), {
    headers: {
      "Content-Type": logo.mimeType,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
