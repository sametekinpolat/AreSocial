import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listRoutes } from "../helpers/api-routes";
import { WITHOUT_ROW, WRITES } from "../helpers/write-rules";

/**
 * Nobody can add a write without deciding what a ban, a mute, a block and a
 * closed community do to it (#465): every write route and server action is in
 * tests/helpers/write-rules.ts, in a row or with a reason why it has none.
 */

const HOW = 'See "Adding a write" in docs/api/README.md';
const ACTIONS = path.resolve(__dirname, "../../src/actions");

const routes = listRoutes()
  .filter((r) => r.method !== "GET")
  .map((r) => `${r.method} ${r.path.replace(/^\/api\/v1/, "")}`);

const actionFiles = readdirSync(ACTIONS).map((file) => ({ file, source: readFileSync(path.join(ACTIONS, file), "utf8") }));
const actions = actionFiles.flatMap(({ file, source }) =>
  [...source.matchAll(/^export\s+(?:async\s+function|const)\s+(\w+)/gm)].map((m) => `${file} ${m[1]}`)
);

const rows = Object.values(WRITES);
const listed = {
  routes: { rows: [...new Set(rows.map((w) => w.api))], exceptions: WITHOUT_ROW.flatMap((e) => e.routes ?? []) },
  actions: { rows: [...new Set(rows.map((w) => w.action))], exceptions: WITHOUT_ROW.flatMap((e) => e.actions ?? []) },
};

describe.each([
  ["write route", routes, listed.routes],
  ["server action", actions, listed.actions],
] as const)("every %s", (_, real, { rows, exceptions }) => {
  const all: string[] = [...rows, ...exceptions];

  it("has a row or a reason", () => {
    expect(real.length).toBeGreaterThan(0);
    expect(real.filter((key) => !all.includes(key)), HOW).toEqual([]);
  });

  it("is listed once, and still exists", () => {
    expect(all.filter((key, i) => all.indexOf(key) !== i)).toEqual([]);
    expect(all.filter((key) => !real.includes(key))).toEqual([]);
  });
});

it("finds every server action: none is exported in a way the list above can't see", () => {
  const hidden = actionFiles.filter(({ source }) => /^export\s+(?!type\b|interface\b|async\s+function\s+\w|const\s+\w)/m.test(source));
  expect(hidden.map((f) => f.file)).toEqual([]);
});
