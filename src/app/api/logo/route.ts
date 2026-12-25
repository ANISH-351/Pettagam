import { getCurrentUser } from "@/server/auth/current-user";
import { prisma } from "@/server/db";

// The logged-in user's company logo. (Public quote / invoice pages will embed the logo in the
// page or PDF themselves, so this route needs a session.) `?v=<updatedAt>` busts the cache.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });

  const logo = await prisma.companyLogo.findUnique({ where: { companyId: user.companyId } });
  if (!logo) return new Response(null, { status: 404 });

  return new Response(Buffer.from(logo.data), {
    headers: {
      "Content-Type": logo.mimeType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
