import { ICON_BACKGROUND, THEME_COLOR } from "@/features/install/metadata";
import en from "../../../messages/en.json";

// What a phone needs to know to put the app on the home screen. Not app/manifest.ts: Next would link that one on
// every page, and the buyers' pages must not offer to install anything (plans/12-demo-pwa-backups.md, default 8).
export function GET() {
  const manifest = {
    id: "/",
    name: en.common.appName,
    short_name: en.common.appName,
    description: en.meta.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "en",
    background_color: ICON_BACKGROUND,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" },
  });
}
