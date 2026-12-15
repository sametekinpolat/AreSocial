import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const appRoot = path.dirname(fileURLToPath(import.meta.url));
// The pnpm workspace root: packages/shared and the hoisted store live above this app.
const workspaceRoot = path.join(appRoot, "../..");

const nextConfig: NextConfig = {
  // The e2e tests build into their own folder so they never clash with `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The Docker image (deploy/Dockerfile) ships the self-contained server
  // only; local runs and the e2e build keep `next start` (#249).
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // BullMQ loads its Redis Lua scripts from files next to its own code at
  // runtime, so it must be required from node_modules, never bundled.
  serverExternalPackages: ["bullmq"],
  // Shared code ships as TypeScript source (#159), so Next compiles it.
  transpilePackages: ["@aresocial/shared"],
  // Pin the workspace root so Turbopack sees packages/shared and doesn't pick
  // up stray lockfiles in parent folders.
  turbopack: {
    root: workspaceRoot,
  },
  outputFileTracingRoot: workspaceRoot,
  // CSP and friends on every response (#102), see src/lib/security-headers.ts.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
};

export default nextConfig;
