import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Include compiled mindprint files in serverless bundles on Vercel
  outputFileTracingIncludes: {
    "/api/**": ["./mindprints/tertius/compiled/**"],
  },
};

export default nextConfig;
