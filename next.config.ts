import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Uploads go through server actions, which check the real limits: company logo 1 MB, Excel
      // import 2 MB. This is a little more, to leave room for what multipart/form-data adds.
      bodySizeLimit: "3mb",
    },
  },
};

export default withNextIntl(nextConfig);
