import { describe, expect, it } from "vitest";
import { contrast, flatten, themeColors, type ColorRole, type ThemeColors } from "@aresocial/shared/design";
import { buttonVariants } from "@/components/ui/button";
import { softTone, solidTone } from "@/components/ui/tones";

/**
 * Text on the kit's coloured backgrounds stays readable (#446). The pairs come
 * from the kit's own class names, so a new tone is checked by itself.
 */

/** Class names that differ from the role they show. */
const ROLE: Record<string, ColorRole> = { "accent-fill": "accent", "accent-fill-fg": "accent-fg" };

/** The colour a `bg-` or `text-` class gives, with an optional state such as `hover:`. */
function colorOf(classes: string, property: "bg" | "text", colors: ThemeColors, state = "") {
  const names = classes
    .split(/\s+/)
    .filter((name) => name.startsWith(`${state}${property}-`))
    .map((name) => name.slice(state.length + property.length + 1));
  const role = names.map((name) => ROLE[name] ?? name).find((name) => name in colors);
  if (!role) throw new Error(`No ${state}${property} role in "${classes}"`);
  return colors[role as ColorRole];
}

describe.each(["light", "dark"] as const)("kit contrast, %s", (scheme) => {
  const colors = themeColors(scheme);
  const ratio = (classes: string, state?: string) =>
    contrast(colorOf(classes, "text", colors, state), flatten(colorOf(classes, "bg", colors, state), colors.surface));

  it.each(Object.entries(solidTone))("keeps text on solid %s readable", (_, classes) => {
    expect(ratio(classes)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(Object.entries(softTone))("keeps text on soft %s readable", (_, classes) => {
    expect(ratio(classes)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["primary", "accent", "event", "soft", "danger", "destructive"] as const)("keeps %s buttons readable", (variant) => {
    expect(ratio(buttonVariants({ variant }))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["danger", "destructive"] as const)("keeps %s buttons readable under the mouse", (variant) => {
    expect(ratio(buttonVariants({ variant }), "hover:")).toBeGreaterThanOrEqual(4.5);
  });
});
