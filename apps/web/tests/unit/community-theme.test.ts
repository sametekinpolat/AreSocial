import { describe, expect, it } from "vitest";
import { contrast } from "@aresocial/shared/design";
import {
  COMMUNITY_SWATCHES,
  colorFromString,
  communityThemeStyle,
  isHexColor,
  readableForeground,
  resolveCommunityColor,
} from "@/lib/theme/community-theme";

const INK = "#101a2d";
const WHITE = "#ffffff";

describe("isHexColor", () => {
  it.each(["#47A0FF", "#abcdef", "#000000"])("accepts %s", (v) => expect(isHexColor(v)).toBe(true));
  it.each(["47A0FF", "#fff", "#ggg000", "#47A0FF00", "", null, 123])("rejects %j", (v) =>
    expect(isHexColor(v)).toBe(false)
  );
});

describe("colorFromString", () => {
  it("is deterministic and case-insensitive", () => {
    expect(colorFromString("Arel")).toBe(colorFromString("arel"));
  });

  it("always returns one of the swatches", () => {
    for (const name of ["a", "arel", "gaming", "photography", "x".repeat(200)]) {
      expect(COMMUNITY_SWATCHES).toContain(colorFromString(name));
    }
  });

  it("spreads names across several swatches", () => {
    const used = new Set(Array.from({ length: 100 }, (_, i) => colorFromString(`community_${i}`)));
    expect(used.size).toBeGreaterThan(COMMUNITY_SWATCHES.length / 2);
  });
});

describe("readableForeground", () => {
  it("picks white on dark and ink on light colours", () => {
    expect(readableForeground("#000000")).toBe(WHITE);
    expect(readableForeground("#ffffff")).toBe(INK);
  });

  it.each(COMMUNITY_SWATCHES)("keeps AA contrast (4.5:1) on swatch %s", (swatch) => {
    expect(contrast(swatch, readableForeground(swatch))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("resolveCommunityColor", () => {
  it("uses a valid custom colour", () => {
    expect(resolveCommunityColor("arel", "#123456")).toBe("#123456");
  });

  it("falls back to the default for missing or invalid custom colours", () => {
    expect(resolveCommunityColor("arel", null)).toBe(colorFromString("arel"));
    expect(resolveCommunityColor("arel", "red")).toBe(colorFromString("arel"));
  });
});

describe("communityThemeStyle", () => {
  it("sets the community colour and its foreground", () => {
    expect(communityThemeStyle("#000000")).toEqual({ "--community": "#000000", "--community-fg": WHITE });
  });
});
