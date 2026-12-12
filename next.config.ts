import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/**": ["./data/dataset.json"] },
};

export default nextConfig;
