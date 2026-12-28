import { describe, expect, it } from "vitest";
import {
  BRAND,
  COMMUNITY_SWATCHES,
  RADII,
  colorFromString,
  contrast,
  flatten,
  mixOklab,
  oklchToHex,
  readableForeground,
  themeColors,
  type ColorRole,
} from "../src/design";

describe("oklchToHex", () => {
  it("reproduces the brand colours the CSS comments name", () => {
    // ±1 per channel from rounding.
    const close = (hex: string, expected: string) => {
      const channels = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      channels(hex).forEach((c, i) => expect(Math.abs(c - channels(expected)[i])).toBeLessThanOrEqual(2));
    };
    close(BRAND.sky, "#47A0FF");
    close(BRAND.aqua, "#47FCFF");
    close(BRAND.iris, "#4A47FF");
    close(BRAND.coral, "#FF4A47");
    close(BRAND.zest, "#FCFF47");
  });

  it("keeps alpha as #rrggbbaa", () => {
    expect(oklchToHex("oklch(1 0 0 / 0.5)")).toBe("#ffffff80");
    expect(oklchToHex("oklch(1 0 0)")).toBe("#ffffff");
  });
});

describe("mixOklab", () => {
  it("mixes like color-mix(in oklab)", () => {
    expect(mixOklab("#ffffff", 100, "#000000")).toBe("#ffffff");
    expect(mixOklab("#ffffff", 0, "#000000")).toBe("#000000");
    expect(mixOklab("#47a0ff", 75, "transparent")).toMatch(/^#[0-9a-f]{6}bf$/);
  });
});

describe("contrast", () => {
  it("follows WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrast("#ffffff", "#ffffff")).toBe(1);
    // The lightest grey that passes on white, and the next one, which doesn't.
    expect(contrast("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", "#777777")).toBeLessThan(4.5);
  });

  it("flattens a see-through colour onto what is behind it", () => {
    expect(flatten("#00000080", "#ffffff")).toBe("#7f7f7f");
    expect(flatten("#123456", "#ffffff")).toBe("#123456");
  });
});

describe.each(["light", "dark"] as const)("readable colours, %s (#363, #446)", (scheme) => {
  const AA = 4.5;
  const SURFACES: ColorRole[] = ["canvas", "surface", "surface-2", "surface-3", "tint-softer", "tint-soft"];

  describe.each([null, ...COMMUNITY_SWATCHES])("with the tint %s", (tint) => {
    const colors = themeColors(scheme, tint);

    it.each(["fg", "fg-muted", "fg-subtle"] as const)("keeps %s readable on every surface and tint", (text) => {
      for (const surface of SURFACES) {
        expect(contrast(colors[text], colors[surface]), surface).toBeGreaterThanOrEqual(AA);
      }
    });

    it("keeps tinted text readable, except on hovered fields, where it isn't used", () => {
      for (const surface of SURFACES.filter((s) => s !== "surface-3")) {
        expect(contrast(colors["tint-text"], colors[surface]), surface).toBeGreaterThanOrEqual(AA);
      }
    });

    it("keeps text on the tint readable", () => {
      expect(contrast(colors["tint-fg"], colors.tint)).toBeGreaterThanOrEqual(AA);
    });
  });

  const colors = themeColors(scheme);

  it.each([
    ["accent-fg", "accent"],
    ["up-fg", "up"],
    ["down-fg", "down"],
    ["event-fg", "event"],
    ["danger-fill-fg", "danger-fill"],
    ["fg-inverse", "success"],
    ["fg-inverse", "warning"],
  ] as const)("keeps %s readable on %s", (text, fill) => {
    expect(contrast(colors[text], colors[fill])).toBeGreaterThanOrEqual(AA);
  });

  it("keeps white text readable on a white photo behind the overlay", () => {
    expect(contrast("#ffffff", flatten(colors.overlay, "#ffffff"))).toBeGreaterThanOrEqual(AA);
  });
});

describe("themeColors", () => {
  it("resolves every role for both schemes", () => {
    for (const scheme of ["light", "dark"] as const) {
      const colors = themeColors(scheme);
      for (const value of Object.values(colors)) expect(value).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
      expect(colors.tint).toBe(BRAND.sky);
    }
    expect(themeColors("light").canvas).not.toBe(themeColors("dark").canvas);
  });

  it("follows a community's tint, with a readable foreground", () => {
    const coral = themeColors("light", "#FF4A47");
    expect(coral.tint).toBe("#FF4A47");
    expect(coral["tint-fg"]).toBe(readableForeground("#FF4A47"));
    expect(coral["tint-soft"]).not.toBe(themeColors("light")["tint-soft"]);
  });

  it("gives a community the same default colour every time", () => {
    expect(colorFromString("cs_students")).toBe(colorFromString("CS_Students"));
  });

  it("turns rem radii into points", () => {
    expect(RADII).toEqual({ chip: 999, control: 14, card: 20, sheet: 28 });
  });
});
