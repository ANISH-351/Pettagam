import { getCurrentUser } from "@/server/auth/current-user";
import { countVisit, findLink } from "@/server/public-links";

/** One more visit by the buyer. The company's own people, signed in on this device, aren't counted. */
export async function POST(_request: Request, { params }: RouteContext<"/p/[token]/visit">) {
  const link = await findLink((await params).token);
  if (!link) return new Response(null, { status: 404 });
  const user = await getCurrentUser();
  if (user?.companyId !== link.companyId) await countVisit(link.id);
  return new Response(null, { status: 204 });
}
