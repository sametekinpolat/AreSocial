/**
 * AreSocial design tokens (#162), shared by the web and the mobile app.
 *
 * The web's source for Tailwind stays `apps/web/src/app/globals.css`, in
 * three layers: primitive scales, semantic roles (light and dark) and the
 * Tailwind mapping. This file mirrors layers 1 and 2 **exactly as the CSS
 * writes them**, and `apps/web/tests/unit/design-tokens.test.ts` fails if
 * the two drift apart. Change a colour in both places.
 *
 * Components use roles (`surface`, `tint`, `fg-muted`...), never primitives.
 * `theme.ts` turns these strings into hex colours for React Native.
 *
 * Shadows and the background glow are left out: native shadows work
 * differently, and the mobile kit defines its own (`theme.ts`).
 */

/** Layer 1: primitive scales (OKLCH). Theme-independent. */
export const PRIMITIVES = {
  sky: {
    50: "oklch(0.975 0.011 252.5)",
    100: "oklch(0.945 0.025 252.5)",
    200: "oklch(0.895 0.052 252.5)",
    300: "oklch(0.83 0.086 252.5)",
    400: "oklch(0.76 0.126 252.5)",
    500: "oklch(0.696 0.164 252.5)",
    600: "oklch(0.6 0.17 252.5)",
    700: "oklch(0.5 0.152 252.5)",
    800: "oklch(0.4 0.122 252.5)",
    900: "oklch(0.3 0.091 252.5)",
    950: "oklch(0.22 0.069 252.5)",
  },
  aqua: {
    50: "oklch(0.975 0.027 196.6)",
    100: "oklch(0.945 0.052 196.6)",
    200: "oklch(0.895 0.09 196.6)",
    300: "oklch(0.905 0.14 196.6)",
    400: "oklch(0.76 0.128 196.6)",
    500: "oklch(0.69 0.116 196.6)",
    600: "oklch(0.6 0.102 196.6)",
    700: "oklch(0.5 0.084 196.6)",
    800: "oklch(0.4 0.068 196.6)",
    900: "oklch(0.3 0.05 196.6)",
    950: "oklch(0.22 0.038 196.6)",
  },
  iris: {
    50: "oklch(0.975 0.011 273.8)",
    100: "oklch(0.945 0.025 273.8)",
    200: "oklch(0.895 0.05 273.8)",
    300: "oklch(0.83 0.084 273.8)",
    400: "oklch(0.76 0.122 273.8)",
    500: "oklch(0.69 0.162 273.8)",
    600: "oklch(0.533 0.261 273.8)",
    700: "oklch(0.5 0.26 273.8)",
    800: "oklch(0.4 0.254 273.8)",
    900: "oklch(0.3 0.191 273.8)",
    950: "oklch(0.22 0.141 273.8)",
  },
  coral: {
    50: "oklch(0.975 0.012 26.1)",
    100: "oklch(0.945 0.027 26.1)",
    200: "oklch(0.895 0.054 26.1)",
    300: "oklch(0.83 0.094 26.1)",
    400: "oklch(0.76 0.142 26.1)",
    500: "oklch(0.669 0.218 26.1)",
    600: "oklch(0.6 0.22 26.1)",
    700: "oklch(0.5 0.202 26.1)",
    800: "oklch(0.4 0.162 26.1)",
    900: "oklch(0.3 0.123 26.1)",
    950: "oklch(0.22 0.091 26.1)",
  },
  zest: {
    50: "oklch(0.975 0.036 110.5)",
    100: "oklch(0.945 0.07 110.5)",
    200: "oklch(0.968 0.192 110.5)",
    300: "oklch(0.83 0.182 110.5)",
    400: "oklch(0.76 0.166 110.5)",
    500: "oklch(0.69 0.15 110.5)",
    600: "oklch(0.6 0.13 110.5)",
    700: "oklch(0.5 0.11 110.5)",
    800: "oklch(0.4 0.088 110.5)",
    900: "oklch(0.3 0.066 110.5)",
    950: "oklch(0.22 0.05 110.5)",
  },
  mint: {
    50: "oklch(0.975 0.029 165)",
    100: "oklch(0.945 0.056 165)",
    200: "oklch(0.895 0.096 165)",
    300: "oklch(0.83 0.16 165)",
    400: "oklch(0.76 0.158 165)",
    500: "oklch(0.69 0.144 165)",
    600: "oklch(0.6 0.126 165)",
    700: "oklch(0.5 0.104 165)",
    800: "oklch(0.4 0.084 165)",
    900: "oklch(0.3 0.064 165)",
    950: "oklch(0.22 0.048 165)",
  },
  ink: {
    0: "oklch(1 0 0)",
    50: "oklch(0.978 0.006 262)",
    100: "oklch(0.952 0.01 262)",
    200: "oklch(0.905 0.016 262)",
    300: "oklch(0.83 0.022 262)",
    400: "oklch(0.72 0.026 262)",
    500: "oklch(0.62 0.028 262)",
    600: "oklch(0.53 0.03 262)",
    700: "oklch(0.45 0.032 262)",
    800: "oklch(0.34 0.036 264)",
    850: "oklch(0.27 0.038 265)",
    900: "oklch(0.225 0.04 266)",
    950: "oklch(0.175 0.036 266)",
    1000: "oklch(0.145 0.03 266)",
  },
} as const;

export type PrimitiveScale = keyof typeof PRIMITIVES;

/**
 * Layer 2: semantic roles, as CSS values (`var(--ink-50)` or an OKLCH colour).
 *
 * `fg`, `fg-muted` and `fg-subtle` are readable as normal text (4.5:1) on every
 * surface and tint, and a fill's `-fg` role on that fill (#363, #446).
 * `tests/design.test.ts` fails when a value gets too faint.
 */
export const ROLES = {
  light: {
    "canvas": "var(--ink-50)",
    "surface": "var(--ink-0)",
    "surface-2": "var(--ink-100)",
    "surface-3": "var(--ink-200)",
    "overlay": "oklch(0.175 0.036 266 / 0.6)",
    "line": "oklch(0.91 0.014 262)",
    "line-strong": "oklch(0.84 0.022 262)",
    "fg": "var(--ink-950)",
    "fg-muted": "oklch(0.4 0.034 262)",
    "fg-subtle": "oklch(0.5 0.03 262)",
    "fg-inverse": "var(--ink-0)",
    "tint": "var(--sky-500)",
    "tint-fg": "var(--ink-950)",
    "accent": "var(--iris-600)",
    "accent-fg": "var(--ink-0)",
    "up": "var(--coral-500)",
    "up-fg": "var(--ink-950)",
    "down": "var(--iris-600)",
    "down-fg": "var(--ink-0)",
    "event": "var(--zest-200)",
    "event-fg": "var(--ink-950)",
    "event-strong": "var(--zest-800)",
    "success": "var(--mint-700)",
    "success-soft": "var(--mint-100)",
    "warning": "var(--zest-800)",
    "warning-soft": "var(--zest-100)",
    "danger": "var(--coral-700)",
    "danger-soft": "var(--coral-100)",
    "danger-fill": "var(--coral-500)",
    "danger-fill-fg": "var(--ink-950)",
  },
  dark: {
    "canvas": "oklch(0.155 0.008 264)",
    "surface": "oklch(0.195 0.009 264)",
    "surface-2": "oklch(0.235 0.01 264)",
    "surface-3": "oklch(0.275 0.011 264)",
    "overlay": "oklch(0.08 0.005 264 / 0.7)",
    "line": "oklch(0.275 0.01 264)",
    "line-strong": "oklch(0.34 0.012 264)",
    "fg": "oklch(0.955 0.004 264)",
    "fg-muted": "oklch(0.79 0.012 264)",
    "fg-subtle": "oklch(0.65 0.012 264)",
    "fg-inverse": "oklch(0.175 0.01 264)",
    "tint": "var(--sky-500)",
    "tint-fg": "var(--ink-950)",
    "accent": "var(--iris-500)",
    "accent-fg": "var(--ink-950)",
    "up": "var(--coral-500)",
    "up-fg": "var(--ink-950)",
    "down": "var(--iris-500)",
    "down-fg": "var(--ink-950)",
    "event": "var(--zest-200)",
    "event-fg": "var(--ink-950)",
    "event-strong": "var(--zest-300)",
    "success": "var(--mint-400)",
    "success-soft": "oklch(0.76 0.158 165 / 0.14)",
    "warning": "var(--zest-300)",
    "warning-soft": "oklch(0.83 0.182 110.5 / 0.14)",
    "danger": "var(--coral-400)",
    "danger-soft": "oklch(0.669 0.218 26.1 / 0.16)",
    "danger-fill": "var(--coral-500)",
    "danger-fill-fg": "var(--ink-950)",
  },
} as const;

export type ColorScheme = keyof typeof ROLES;
export type BaseRole = keyof (typeof ROLES)["light"];

/**
 * Roles derived from the tint, as percentages of `color-mix(in oklab, ...)`:
 * `soft` is 14% tint over `surface`, `text` 60% tint over `fg`, `ring` the
 * tint at 75% opacity. Recomputed wherever the tint changes (communities).
 */
export const TINT_MIX = {
  soft: { percent: 14, with: "surface" },
  softer: { percent: 7, with: "surface" },
  line: { percent: 40, with: "line" },
  text: { percent: 60, with: "fg" },
  ring: { percent: 75, with: "transparent" },
} as const;

/** Corner radii, as the CSS writes them. */
export const RADII_CSS = {
  chip: "999px",
  control: "0.875rem",
  card: "1.25rem",
  sheet: "1.75rem",
} as const;

/** Bar heights, as the CSS writes them. */
export const LAYOUT_CSS = {
  topbar: "3.5rem",
  bottombar: "4rem",
} as const;

/** Font families: display for headings, body for text, mono for code (Google Fonts). */
export const FONTS = {
  display: "Bricolage Grotesque",
  body: "Figtree",
  mono: "Geist Mono",
} as const;
