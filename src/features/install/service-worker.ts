import en from "../../../messages/en.json";
import ta from "../../../messages/ta.json";
import { ICON_BACKGROUND } from "./metadata";

// The page for "no connection", and the script in the browser that shows it. The page is part of the script, so
// nothing else is kept on the phone: no customers, no amounts, no pages (default 1). When a text below changes,
// the script changes too, and the browsers fetch it by themselves.

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[sign] ?? sign);

const textsOf = ({ offline }: Pick<typeof en, "offline">) => ({
  title: escapeHtml(offline.title),
  text: escapeHtml(offline.text),
  retry: escapeHtml(offline.retry),
  sent: escapeHtml(offline.sent),
});

/** Both languages: the script doesn't know which one the person reads. */
export function offlinePage(): string {
  const [english, tamil] = [textsOf(en), textsOf(ta)];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${english.title} · ${escapeHtml(en.common.appName)}</title>
<style>
body { margin: 0; min-height: 100vh; min-height: 100dvh; box-sizing: border-box; padding: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; text-align: center; font: 16px/1.6 system-ui, sans-serif; background: ${ICON_BACKGROUND}; color: #131822; }
h1, h2 { margin: 0 0 4px; font-size: 20px; line-height: 1.4; }
p { margin: 0 auto; max-width: 26rem; color: #545b68; }
button { min-height: 48px; padding: 10px 24px; border: 0; border-radius: 12px; font: 600 16px/1.4 system-ui, sans-serif; background: #1a48bc; color: #fcfcfc; cursor: pointer; }
button:focus-visible { outline: 3px solid #7f9ce5; outline-offset: 2px; }
.sent { display: none; }
[data-sent] .sent { display: block; }
[data-sent] :is(.text, button) { display: none; }
</style>
</head>
<body>
<svg viewBox="0 0 32 32" width="56" height="56" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1a48bc"/><path d="M8 13.5h16v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z M7 10.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H7z" fill="#fcfcfc"/><rect x="14" y="12" width="4" height="5" rx="1" fill="#1a48bc"/></svg>
<section><h1>${english.title}</h1><p class="text">${english.text}</p><p class="sent">${english.sent}</p></section>
<section lang="ta"><h2>${tamil.title}</h2><p class="text">${tamil.text}</p><p class="sent">${tamil.sent}</p></section>
<button type="button">${english.retry} · <span lang="ta">${tamil.retry}</span></button>
<script>
// A form that was being sent (data-sent) is never sent again by itself.
if (!document.documentElement.hasAttribute("data-sent")) {
  const again = () => location.reload();
  const look = async () => {
    if (document.hidden) return;
    try {
      const answer = await fetch("/manifest.webmanifest", { cache: "no-store" });
      if (answer.ok) again();
    } catch {}
  };
  document.querySelector("button").addEventListener("click", again);
  addEventListener("online", look);
  document.addEventListener("visibilitychange", look);
  setInterval(look, 5000);
}
</script>
</body>
</html>`;
}

/** Only for opening a page: everything else goes past it, and the buyers' pages too. */
export function serviceWorker(): string {
  return `const PAGE = ${JSON.stringify(offlinePage())};
// What Nginx answers while the app itself isn't running, for example during an update.
const NOT_RUNNING = [502, 504];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  // Preload: the page is asked for at once, not only after this script has started.
  event.waitUntil(Promise.all([self.registration.navigationPreload?.enable(), self.clients.claim()]));
});
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || new URL(event.request.url).pathname.startsWith("/p/")) return;
  event.respondWith(open(event));
});

async function open(event) {
  try {
    const answer = (await event.preloadResponse) ?? (await fetch(event.request));
    if (!NOT_RUNNING.includes(answer.status)) return answer;
  } catch {}
  const page = event.request.method === "GET" ? PAGE : PAGE.replace("<html", "<html data-sent");
  return new Response(page, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
`;
}
