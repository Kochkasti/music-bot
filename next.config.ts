import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // grammY + music-metadata ship ESM/Node libs; let Next bundle them for server routes.
  serverExternalPackages: ["grammy", "music-metadata"],
  turbopack: {
    // Multiple lockfiles exist in this workspace; pin the project root.
    root: path.resolve(process.cwd()),
  },
};

export default nextConfig;
