import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // /api/* belongs to the Go functions on Vercel (api/*.go). In development, set
  // AUDIT_DEV_URL=http://localhost:8787 and run `go run ./tools/devserver` to use them;
  // without it the app falls back to the TypeScript audit engine.
  async rewrites() {
    const goDev = process.env.NODE_ENV !== "production" ? process.env.AUDIT_DEV_URL : undefined;
    return goDev ? [{ source: "/api/:path*", destination: `${goDev.replace(/\/+$/, "")}/api/:path*` }] : [];
  },
  turbopack: {
    // Pin the project root so a stray lockfile in a parent folder is never picked up.
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
