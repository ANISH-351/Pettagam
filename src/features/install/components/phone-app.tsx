"use client";

import { useEffect } from "react";
import "../prompt";

/**
 * On the login and the signed-in screens: gets the "no connection" page ready (service-worker.ts), and listens for
 * the browser saying that the app can be installed. Not in `npm run dev`, where a stopped server is normal.
 */
export function PhoneApp() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined); // the app works without it
  }, []);
  return null;
}
