export type Device = "iphone" | "android" | "computer";

/**
 * Which steps to show. An iPad calls itself a Mac; only its touch screen (`touchPoints`, known in the browser)
 * tells the difference.
 */
export function deviceOf(userAgent: string, touchPoints = 0): Device {
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) return "iphone";
  return /android/i.test(userAgent) ? "android" : "computer";
}
