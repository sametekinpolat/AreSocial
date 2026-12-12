import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LAYOUT_CSS, PRIMITIVES, RADII_CSS, ROLES, TINT_MIX } from "@aresocial/shared/design";

/**
 * Keeps the shared design tokens (`packages/shared/src/design/tokens.ts`,
 * used by the mobile app) identical to the web's `globals.css` (#162).
 * If this fails, change the colour in both places.
 */

const css = readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");

/** The custom properties of the block that follows `marker`. */
function block(marker: string, opener: string) {
  const start = css.indexOf(opener, css.indexOf(marker)) + opener.length;
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, " ").trim()])
  );
}

const primitives = block("Layer 1: primitive scales", ":root {");
const light = block("Layer 2: semantic roles — LIGHT", ":root {");
const dark = block("Layer 2: semantic roles — DARK", ".dark {");
const NOT_SHARED = ["sh-card", "sh-float", "sh-press", "glow"];

const only = (vars: Record<string, string>, keep: (name: string) => boolean) =>
  Object.fromEntries(Object.entries(vars).filter(([name]) => keep(name)));

describe("design tokens match globals.css", () => {
  it("has the same primitive scales", () => {
    const shared = Object.fromEntries(
      Object.entries(PRIMITIVES).flatMap(([scale, steps]) => Object.entries(steps).map(([step, v]) => [`${scale}-${step}`, v]))
    );
    expect(shared).toEqual(only(primitives, (name) => /^(sky|aqua|iris|coral|zest|mint|ink)-\d+$/.test(name)));
  });

  it("has the same light and dark roles", () => {
    expect(ROLES.light).toEqual(only(light, (name) => !NOT_SHARED.includes(name)));
    expect(ROLES.dark).toEqual(only(dark, (name) => !NOT_SHARED.includes(name)));
  });

  it("derives the tint roles with the same mixes", () => {
    for (const [name, { percent, with: other }] of Object.entries(TINT_MIX)) {
      const variable = name === "ring" ? "--ring" : `--tint-${name}`;
      const target = other === "transparent" ? "transparent" : `var\\(--${other}\\)`;
      expect(css).toMatch(new RegExp(`${variable}: color-mix\\(in oklab, var\\(--tint\\) ${percent}%, ${target}\\)`));
    }
  });

  it("has the same radii and bar heights", () => {
    expect(RADII_CSS).toEqual({
      chip: primitives["r-chip"],
      control: primitives["r-control"],
      card: primitives["r-card"],
      sheet: primitives["r-sheet"],
    });
    expect(LAYOUT_CSS).toEqual({ topbar: primitives["topbar-h"], bottombar: primitives["bottombar-h"] });
  });
});
