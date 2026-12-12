import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Keeps docs/api/README.md in step with the code (#161): every `/api/v1`
 * route must have a row in its reference table, every row must match a real
 * route, and every route must be built with `withApi()`.
 */

const WEB = path.resolve(__dirname, "../..");
const API_DIR = path.join(WEB, "src/app/api/v1");
const DOC = path.resolve(WEB, "../../docs/api/README.md");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return entry === "route.ts" ? [full] : [];
  });
}

/** `src/app/api/v1/posts/[id]/route.ts` → `/api/v1/posts/{id}` */
function urlPath(file: string) {
  const relative = path.relative(path.join(WEB, "src/app"), path.dirname(file)).split(path.sep).join("/");
  return "/" + relative.replace(/\[([^\]]+)\]/g, "{$1}");
}

function exportedMethods(source: string) {
  return METHODS.filter((m) => new RegExp(`export\\s+(const|async\\s+function|function)\\s+${m}\\b`).test(source));
}

const routes = routeFiles(API_DIR).flatMap((file) => {
  const source = readFileSync(file, "utf8");
  return exportedMethods(source).map((method) => ({ method, path: urlPath(file), file, source }));
});

/** Rows of the reference table: | `GET` | `/api/v1/...` | ... */
const documented = [...readFileSync(DOC, "utf8").matchAll(/^\|\s*`([A-Z]+)`\s*\|\s*`(\/api\/v1\/[^`]*)`\s*\|/gm)].map(
  (m) => `${m[1]} ${m[2]}`
);

describe("API docs", () => {
  it("finds the routes and the reference table", () => {
    expect(routes.length).toBeGreaterThan(0);
    expect(documented.length).toBeGreaterThan(0);
  });

  it("documents every /api/v1 route", () => {
    const missing = routes.map((r) => `${r.method} ${r.path}`).filter((key) => !documented.includes(key));
    expect(missing, "Add these to the reference table in docs/api/README.md").toEqual([]);
  });

  it("documents only routes that exist", () => {
    const real = routes.map((r) => `${r.method} ${r.path}`);
    expect(documented.filter((key) => !real.includes(key)), "Remove or fix these rows in docs/api/README.md").toEqual([]);
  });

  it("builds every route with withApi()", () => {
    const bare = routes.filter((r) => !new RegExp(`export\\s+const\\s+${r.method}\\s*=\\s*withApi\\(`).test(r.source));
    expect(bare.map((r) => `${r.method} ${r.path}`)).toEqual([]);
  });
});
