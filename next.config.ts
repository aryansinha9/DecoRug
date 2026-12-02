import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  // Stock, prices and enquiries must always be fresh, so the app uses the
  // request-time (dynamic) rendering model rather than Cache Components.
  // Pages can opt into caching later once the design is settled.
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Customer uploads go straight to /api/uploads, so actions stay small.
      bodySizeLimit: "2mb",
    },
  },
  images: {
    localPatterns: [
      { pathname: "/media/**", search: "" },
      { pathname: "/placeholders/**", search: "" },
    ],
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/rugs/sizing-guide", destination: "/guides/rug-sizing-guide", permanent: true },
      { source: "/showroom", destination: "/visit", permanent: true },
      { source: "/what-to-bring", destination: "/visit#what-to-bring", permanent: true },
    ];
  },
};

export default nextConfig;
