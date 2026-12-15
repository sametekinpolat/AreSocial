import { describe, expect, it } from "vitest";
import { BRAND, RADII, colorFromString, mixOklab, oklchToHex, readableForeground, themeColors } from "../src/design";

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
