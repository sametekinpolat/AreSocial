import type { Config } from "tailwindcss";
import { BRAND, RADII, ROLES, type ColorRole } from "@aresocial/shared/design";

/**
 * Tailwind for the app (#162). Colours are CSS variables that the root
 * <ThemeProvider> fills from `themeColors()` (shared tokens), so `bg-surface`,
 * `text-fg`, `bg-tint` and friends follow light/dark and community tints,
 * like the web's classes. Never use Tailwind's default palette in the app.
 */

const TINT_ROLES: ColorRole[] = ["tint-soft", "tint-softer", "tint-line", "tint-text", "ring"];
const roles = [...(Object.keys(ROLES.light) as ColorRole[]), ...TINT_ROLES];

/** Role names as the web's Tailwind names them (`--accent` is `accent-fill` there). */
const WEB_NAME: Partial<Record<ColorRole, string>> = { accent: "accent-fill", "accent-fg": "accent-fill-fg" };

const colors = Object.fromEntries(roles.map((role) => [WEB_NAME[role] ?? role, `var(--${role})`]));

export default {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    // Only the design system's colours, no Tailwind defaults.
    // `white` is the ink-0 primitive, for text on solid danger/success fills (as on the web).
    colors: { transparent: "transparent", white: "#ffffff", ...colors, brand: BRAND },
    extend: {
      borderRadius: {
        chip: `${RADII.chip}px`,
        control: `${RADII.control}px`,
        card: `${RADII.card}px`,
        sheet: `${RADII.sheet}px`,
      },
      fontFamily: {
        body: ["Figtree_400Regular"],
        "body-medium": ["Figtree_500Medium"],
        "body-semibold": ["Figtree_600SemiBold"],
        "body-bold": ["Figtree_700Bold"],
        // Real italic faces: iOS doesn't slant a custom font by itself.
        "body-italic": ["Figtree_400Regular_Italic"],
        "body-medium-italic": ["Figtree_500Medium_Italic"],
        "body-semibold-italic": ["Figtree_600SemiBold_Italic"],
        "body-bold-italic": ["Figtree_700Bold_Italic"],
        display: ["BricolageGrotesque_700Bold"],
        "display-semibold": ["BricolageGrotesque_600SemiBold"],
        // The web's code face (Geist Mono).
        mono: ["GeistMono_400Regular"],
      },
    },
  },
  plugins: [],
} satisfies Config;
