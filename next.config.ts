import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["js2.blockelite.cn"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
