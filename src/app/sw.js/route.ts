import { serviceWorker } from "@/features/install/service-worker";

export function GET() {
  return new Response(serviceWorker(), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
