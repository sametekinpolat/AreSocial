import { mixOklab, oklchToHex } from "./color";
import { LAYOUT_CSS, PRIMITIVES, RADII_CSS, ROLES, TINT_MIX, type BaseRole, type ColorScheme, type PrimitiveScale } from "./tokens";
import { readableForeground } from "./community";

/**
 * Resolved themes for React Native (#162): every role as a hex colour, for
 * light or dark, optionally with a community's tint. The same roles and
 * maths as the web's CSS, so both look alike.
 */

export type TintRole = "tint-soft" | "tint-softer" | "tint-line" | "tint-text" | "ring";
export type ColorRole = BaseRole | TintRole;
export type ThemeColors = Record<ColorRole, string>;

/** Pixels in 1rem, on the web and in the app (`inlineRem` in its metro.config.js). */
export const REM = 16;
const VAR_RE = /^var\(--([a-z]+)-(\d+)\)$/;

/** A role's CSS value (`var(--ink-50)` or `oklch(...)`) as hex. */
function resolve(value: string): string {
  const ref = VAR_RE.exec(value);
  if (ref) {
    const scale = PRIMITIVES[ref[1] as PrimitiveScale] as Record<string, string> | undefined;
    const primitive = scale?.[ref[2]];
    if (!primitive) throw new Error(`Unknown primitive: ${value}`);
    return oklchToHex(primitive);
  }
  return oklchToHex(value);
}

const baseCache = new Map<ColorScheme, Record<BaseRole, string>>();

function baseColors(scheme: ColorScheme): Record<BaseRole, string> {
  let colors = baseCache.get(scheme);
  if (!colors) {
    colors = Object.fromEntries(
      Object.entries(ROLES[scheme]).map(([role, value]) => [role, resolve(value)])
    ) as Record<BaseRole, string>;
    baseCache.set(scheme, colors);
  }
  return colors;
}

/**
 * Every colour role for `scheme`. With `tint` (a community's hex colour,
 * see `resolveCommunityColor`), the tint roles follow it, like the web's
 * `<CommunityTheme>`.
 */
export function themeColors(scheme: ColorScheme, tint?: string | null): ThemeColors {
  const base = { ...baseColors(scheme) };
  if (tint) {
    base.tint = tint;
    base["tint-fg"] = readableForeground(tint);
  }
  const derived = Object.fromEntries(
    Object.entries(TINT_MIX).map(([name, { percent, with: other }]) => [
      name === "ring" ? "ring" : `tint-${name}`,
      mixOklab(base.tint, percent, other === "transparent" ? "transparent" : base[other]),
    ])
  ) as Record<TintRole, string>;
  return { ...base, ...derived };
}

const rem = (value: string) => (value.endsWith("rem") ? parseFloat(value) * REM : parseFloat(value));

/** Corner radii in points. */
export const RADII = {
  chip: rem(RADII_CSS.chip),
  control: rem(RADII_CSS.control),
  card: rem(RADII_CSS.card),
  sheet: rem(RADII_CSS.sheet),
} as const;

/** Bar heights in points. */
export const LAYOUT = {
  topbar: rem(LAYOUT_CSS.topbar),
  bottombar: rem(LAYOUT_CSS.bottombar),
} as const;

/** Brand colours, for illustrations and gradients only. */
export const BRAND = {
  sky: oklchToHex(PRIMITIVES.sky[500]),
  aqua: oklchToHex(PRIMITIVES.aqua[300]),
  iris: oklchToHex(PRIMITIVES.iris[600]),
  coral: oklchToHex(PRIMITIVES.coral[500]),
  zest: oklchToHex(PRIMITIVES.zest[200]),
} as const;
