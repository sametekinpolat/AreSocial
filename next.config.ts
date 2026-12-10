import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // The e2e tests build into their own folder so they never clash with `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // BullMQ loads its Redis Lua scripts from files next to its own code at
  // runtime, so it must be required from node_modules, never bundled.
  serverExternalPackages: ["bullmq"],
  // Pin the workspace root so Turbopack doesn't pick up stray lockfiles in parent folders.
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;
