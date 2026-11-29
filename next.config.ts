import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Include compiled agent mindprint files in serverless bundles on Vercel
  outputFileTracingIncludes: {
    "/api/**": ["./agent/compiled/**"],
  },
};

export default nextConfig;
