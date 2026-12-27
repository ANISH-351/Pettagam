import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

// The server gave no answer: no internet, or it was cut off on the way. Next would show the error page
// instead, and everything typed in the form would be gone.
//
// Whether the server got it can't be known from here: the connection may have broken after saving. That is
// why nothing is ever sent again by itself, and why every form has a key of its own (src/server/once.ts).

/** `updated`: this page is older than the server, which doesn't know its form any more. */
export type Trouble = "offline" | "updated" | "failed";

// "Failed to fetch" and "network error" in Chrome, "NetworkError …" in Firefox, "Load failed" and "The network
// connection was lost" in Safari; "Connection closed" when the answer broke off halfway.
const NO_CONNECTION = /fetch|network|load failed|connection|internet/i;

/** Why a call of the server failed. Next's own signals, like a redirect, go on their way. */
export function troubleOf(error: unknown, online: boolean = navigator.onLine): Trouble {
  unstable_rethrow(error);
  if (unstable_isUnrecognizedActionError(error)) return "updated";
  if (!online || (error instanceof Error && NO_CONNECTION.test(error.message))) return "offline";
  console.error(error);
  return "failed";
}

type Field = { name: string; type: string };

/**
 * What stands in the form, in the shape a Server Action returns it: a box without a tick is "". Passwords and
 * files are left out; `complete` tells whether there were none.
 */
export function typedIn(data: FormData, fields: Iterable<Field>): { values: Record<string, string>; complete: boolean } {
  const values: Record<string, string> = {};
  const secret = new Set<string>();
  let complete = true;
  for (const { name, type } of fields) {
    if (!name) continue;
    if (type === "password") secret.add(name);
    else if (type !== "file") values[name] = "";
  }
  for (const [name, value] of data) {
    if (typeof value !== "string") complete &&= value.size === 0;
    else if (secret.has(name)) complete &&= value === "";
    else values[name] = value;
  }
  return { values, complete };
}

/** A key for one form. Not crypto.randomUUID(): that one only works on https. */
export const newFormKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
