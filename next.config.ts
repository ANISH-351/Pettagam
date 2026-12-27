import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// What the browser may do with our pages. Nothing is loaded from other sites, and no other site can show ours in
// a frame. Next writes small scripts into its pages, so 'unsafe-inline' has to stay (its guide "Content Security
// Policy", without nonces). HTTPS only (HSTS) is said by Nginx: deploy/nginx.conf.
const PAGE_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");
const EVERYWHERE = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers: async () => [
    { source: "/:path*", headers: EVERYWHERE },
    // Not for /api/: files, among them PDFs, which Chrome opens with a viewer of its own. The dev server needs more.
    ...(process.env.NODE_ENV === "production"
      ? [{ source: "/((?!api/).*)", headers: [{ key: "Content-Security-Policy", value: PAGE_POLICY }] }]
      : []),
  ],
  experimental: {
    serverActions: {
      // Uploads go through server actions, which check the real limits: company logo 1 MB, Excel
      // import 2 MB. This is a little more, to leave room for what multipart/form-data adds.
      bodySizeLimit: "3mb",
    },
  },
};

export default withNextIntl(nextConfig);
