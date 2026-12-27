import type { Metadata } from "next";
import en from "../../../messages/en.json";

/** The bar of the browser or the phone around the app. */
export const THEME_COLOR = "#1e3a8a";
/** Behind the icon while the app starts: the background of our pages. */
export const ICON_BACKGROUND = "#f4f6f8";

/** Makes the login and the signed-in screens an app that can be put on the home screen. */
export const INSTALLABLE: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: en.common.appName, statusBarStyle: "default" },
};
