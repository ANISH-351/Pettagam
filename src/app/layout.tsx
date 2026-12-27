import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Tamil } from "next/font/google";
import { THEME_COLOR } from "@/features/install/metadata";
import en from "../../messages/en.json";
import "./globals.css";

// Both fonts are downloaded at build time and served from our own server (nothing loads from Google).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-tamil", display: "swap" });

export const metadata: Metadata = {
  title: { default: en.common.appName, template: `%s · ${en.common.appName}` },
  description: en.meta.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: THEME_COLOR,
};

// The root layout stays static: it reads no cookies. The signed-in and login layouts below it
// read the language and the session, and set `lang` on their own wrapper.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${tamil.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
