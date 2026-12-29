import { contrast } from "./color";

/**
 * Community colours (#162), shared so the web and the app give a community
 * the same colour. Every community gets one of these by default (picked from
 * its name). Later, moderators will be able to save any custom hex; it flows
 * through the same functions.
 *
 * All swatches sit in the AreSocial harmony and keep ≥ 4.5:1 contrast for
 * their chosen foreground.
 */
export const COMMUNITY_SWATCHES = [
  "#47A0FF", // sky   (brand)
  "#4A47FF", // iris  (brand)
  "#FF4A47", // coral (brand)
  "#0DB1B3", // aqua  (deepened for legibility)
  "#08B785", // mint
  "#A66BFF", // violet
  "#FF5AA8", // pink
  "#FF8A3D", // tangerine
  "#B7B903", // zest  (deepened)
  "#2FC3F0", // lagoon
] as const;

const HEX_RE = /^#([0-9a-f]{6})$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_RE.test(value);
}

/** FNV-1a with a final avalanche, so similar names spread across swatches. */
function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return hash >>> 0;
}

/** Stable default colour for a community (or any string, e.g. a username). */
export function colorFromString(seed: string): string {
  return COMMUNITY_SWATCHES[hashString(seed.toLowerCase()) % COMMUNITY_SWATCHES.length];
}

const INK = "#101a2d";
const WHITE = "#ffffff";

/** Picks dark ink or white, whichever reads better on `hex`. */
export function readableForeground(hex: string): string {
  return contrast(hex, INK) >= contrast(hex, WHITE) ? INK : WHITE;
}

/**
 * The colour a community should use: the saved custom colour if valid,
 * otherwise the default for its name.
 */
export function resolveCommunityColor(name: string, customColor?: string | null) {
  return isHexColor(customColor) ? customColor : colorFromString(name);
}
