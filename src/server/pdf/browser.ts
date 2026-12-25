import "server-only";
import { existsSync } from "node:fs";
import puppeteer, { type Browser } from "puppeteer-core";

// Turns a page of this app into an A4 PDF with the Chrome (or Chromium) that is installed on the
// computer. One Chrome is shared, prints one page at a time, and closes when nothing was printed for
// a while: it needs a few hundred MB of memory, and small servers don't have much.

const IDLE_MS = 5 * 60_000;
const PAGE_MS = 45_000; // the dev server also has to compile the page the first time

const USUAL_PLACES = [
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];

function chromePath(): string {
  const path = process.env.CHROME_PATH || USUAL_PLACES.find((place) => existsSync(place));
  if (!path) throw new Error("Chrome was not found. Install it, or set CHROME_PATH in .env (see .env.example).");
  return path;
}

type Printer = { browser: Promise<Browser> | null; queue: Promise<unknown>; idle: NodeJS.Timeout | null };
// The dev server reloads modules on every change; without this each reload would leave a Chrome behind.
const globalForPdf = globalThis as unknown as { pdfPrinter?: Printer };
const printer = (globalForPdf.pdfPrinter ??= { browser: null, queue: Promise.resolve(), idle: null });

async function openBrowser(): Promise<Browser> {
  const running = await printer.browser?.catch(() => null);
  if (running?.connected) return running;
  printer.browser = puppeteer.launch({
    executablePath: chromePath(),
    args: ["--disable-extensions", "--disable-dev-shm-usage"],
  });
  return printer.browser;
}

function closeWhenIdle() {
  if (printer.idle) clearTimeout(printer.idle);
  printer.idle = setTimeout(() => {
    const { browser } = printer;
    printer.browser = null;
    void browser?.then((open) => open.close()).catch(() => undefined);
  }, IDLE_MS);
  printer.idle.unref();
}

const PAGE_NUMBERS = '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span>';

async function print(path: string, footer: string, numbered: boolean): Promise<Uint8Array> {
  const browser = await openBrowser();
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(PAGE_MS);
    // The app itself, on this computer: Next sets PORT to the one it listens on.
    await page.goto(`http://localhost:${process.env.PORT || 3000}${path}`, { waitUntil: "load" });
    // Not the status: Next answers 200 before the page has checked its address.
    await page.waitForSelector("[data-print-ready]", { timeout: 5000 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "16mm", left: "12mm", right: "12mm" },
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;padding:0 12mm;font-family:Arial,sans-serif;font-size:8px;color:#64748b;display:flex;justify-content:space-between"><span>${footer}</span>${numbered ? PAGE_NUMBERS : ""}</div>`,
    });
  } finally {
    await page.close().catch(() => undefined);
  }
}

/**
 * `footer` is plain text of our own (the document's number), shown left of the page number. Several copies in
 * one file aren't numbered: Chrome can't start at 1 again for each of them.
 */
export function printPdf(path: string, footer: string, { numbered }: { numbered: boolean }): Promise<Uint8Array> {
  const escaped = footer.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
  const job = printer.queue.then(() => {
    if (printer.idle) clearTimeout(printer.idle);
    return print(path, escaped, numbered);
  });
  // The next one waits for this one, whether it worked or not.
  printer.queue = job.catch(() => undefined).finally(closeWhenIdle);
  return job;
}
