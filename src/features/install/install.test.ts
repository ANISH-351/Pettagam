import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ta from "../../../messages/ta.json";
import { deviceOf } from "./device";
import { offlinePage, serviceWorker } from "./service-worker";

describe("deviceOf", () => {
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
  it("knows phones and computers", () => {
    expect(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe("iphone");
    expect(deviceOf("Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0.0.0 Mobile Safari/537.36")).toBe("android");
    expect(deviceOf("Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36")).toBe("computer");
    expect(deviceOf("")).toBe("computer");
  });
  it("tells an iPad from a Mac by its touch screen", () => {
    expect(deviceOf(MAC, 0)).toBe("computer");
    expect(deviceOf(MAC, 5)).toBe("iphone");
  });
});

describe("the page without connection", () => {
  it("speaks both languages", () => {
    const page = offlinePage();
    for (const { offline } of [en, ta]) {
      expect(page).toContain(offline.title);
      expect(page).toContain(offline.retry);
    }
  });
  it("needs nothing from the network", () => {
    expect(offlinePage()).not.toMatch(/(src|href)=|url\(|@import/);
  });
});

describe("the script in the browser", () => {
  const load = () => {
    const handlers: Record<string, (event: unknown) => void> = {};
    const self = { addEventListener: (name: string, handler: (event: unknown) => void) => (handlers[name] = handler), skipWaiting: () => undefined };
    let answer: () => Promise<{ status: number }> = async () => ({ status: 200 });
    new Function("self", "fetch", serviceWorker())(self, () => answer());
    const open = async (path: string, method = "GET", mode = "navigate") => {
      let given: Promise<Response | { status: number }> | null = null;
      handlers.fetch({
        request: { url: `https://example.com${path}`, method, mode },
        preloadResponse: Promise.resolve(undefined),
        respondWith: (value: typeof given) => (given = value),
      });
      return given as Promise<Response> | null;
    };
    return { open, server: (next: typeof answer) => (answer = next) };
  };
  const cut = () => Promise.reject(new TypeError("Failed to fetch"));

  it("passes on what the server says", async () => {
    const { open, server } = load();
    expect(await open("/orders")).toEqual({ status: 200 });
    server(async () => ({ status: 503 })); // our own "the printer is busy"
    expect(await open("/orders")).toEqual({ status: 503 });
  });
  it("shows its page without internet, and while the app isn't running", async () => {
    const { open, server } = load();
    for (const answer of [cut, async () => ({ status: 502 }), async () => ({ status: 504 })]) {
      server(answer);
      const page = await (await open("/orders"))!.text();
      expect(page).toContain(en.offline.title);
      expect(page).not.toContain("<html data-sent");
    }
  });
  it("marks a form, which must not be sent again by itself", async () => {
    const { open, server } = load();
    server(cut);
    expect(await (await open("/api/quotes/1/send", "POST"))!.text()).toContain("<html data-sent");
  });
  it("leaves saving, pictures and the buyers' pages alone", async () => {
    const { open } = load();
    expect(await open("/orders", "POST", "cors")).toBeNull();
    expect(await open("/p/abc")).toBeNull();
  });
});
