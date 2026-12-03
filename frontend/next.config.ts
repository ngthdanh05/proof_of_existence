import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Public settings are compiled at build time. Keep local env files out of
  // traced server bundles, including prebuilt Vercel deployments.
  outputFileTracingExcludes: {
    "/*": ["./.env", "./.env.*"],
  },
};

export default nextConfig;
