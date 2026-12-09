import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Pin the workspace root so Turbopack doesn't pick up stray lockfiles in parent folders.
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;
