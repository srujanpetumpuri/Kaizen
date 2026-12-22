import type { NextConfig } from "next";

// artwork and fonts rarely change: let the browser keep them for a week instead of re-checking
// on every visit (rename a file when you replace it)
const CACHE_A_WEEK = [
  { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
];

const nextConfig: NextConfig = {
  /* config options here */
  async headers() {
    return ["Background", "Newt", "spider", "fonts"]
      .map((dir) => ({ source: `/${dir}/:path*`, headers: CACHE_A_WEEK }))
      .concat([{ source: "/logo.webp", headers: CACHE_A_WEEK }]);
  },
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
};

export default nextConfig;
