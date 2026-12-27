import { afterEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { newFormKey, troubleOf, typedIn } from "./trouble";

afterEach(() => vi.restoreAllMocks());

describe("troubleOf", () => {
  it("knows a lost connection in every browser", () => {
    for (const text of [
      "Failed to fetch",
      "network error",
      "NetworkError when attempting to fetch resource.",
      "Load failed",
      "The network connection was lost.",
      "The Internet connection appears to be offline.",
      "Connection closed.",
    ]) {
      expect(troubleOf(new TypeError(text), true)).toBe("offline");
    }
  });
  it("believes the browser when it says offline", () => {
    expect(troubleOf(new Error("?"), false)).toBe("offline");
  });
  it("calls anything else a failure, and leaves a note for the developer", () => {
    const note = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(troubleOf(new Error("An unexpected response was received from the server."), true)).toBe("failed");
    expect(note).toHaveBeenCalledOnce();
  });
  it("lets a redirect through", () => {
    const signal = (() => {
      try {
        redirect("/login");
      } catch (error) {
        return error;
      }
    })();
    expect(() => troubleOf(signal, true)).toThrow();
  });
});

describe("typedIn", () => {
  const field = (name: string, type = "text") => ({ name, type });
  it("keeps every text, and a box without a tick as empty", () => {
    const data = new FormData();
    data.set("name", "Velan Stores");
    data.set("city", "");
    const fields = [field("name"), field("city"), field("whatsappSame", "checkbox"), field("", "submit")];
    expect(typedIn(data, fields)).toEqual({ values: { name: "Velan Stores", city: "", whatsappSame: "" }, complete: true });
  });
  it("keeps the last one of several with the same name", () => {
    const data = new FormData();
    data.append("mode", "UPI");
    data.append("mode", "CASH");
    expect(typedIn(data, []).values).toEqual({ mode: "CASH" });
  });
  it("never keeps a password", () => {
    const data = new FormData();
    data.set("current", "secret-1");
    const { values, complete } = typedIn(data, [field("current", "password")]);
    expect(values).toEqual({});
    expect(complete).toBe(false);
  });
  it("says so when a file has to be chosen again", () => {
    const data = new FormData();
    data.set("file", new File(["x"], "logo.png"));
    expect(typedIn(data, [field("file", "file")])).toEqual({ values: {}, complete: false });
    const none = new FormData();
    none.set("file", new File([], ""));
    expect(typedIn(none, [field("file", "file")]).complete).toBe(true);
  });
});

it("makes a new key every time, of a length the server takes", () => {
  const keys = new Set(Array.from({ length: 50 }, newFormKey));
  expect(keys.size).toBe(50);
  for (const key of keys) expect(key).toMatch(/^[0-9a-f]{32}$/);
});
