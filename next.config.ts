import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.OCI_STANDALONE === "1" ? "standalone" : undefined,
};

export default nextConfig;
