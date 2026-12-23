import { extendTailwindMerge, type ClassNameValue } from "tailwind-merge";
import { RADII } from "@aresocial/shared/design";

/** Tailwind's own names are known already; our corner names (`rounded-card`…) are not. */
const merge = extendTailwindMerge({ extend: { theme: { borderRadius: Object.keys(RADII) } } });

/**
 * Joins class names, skipping falsy ones. When two set the same style the last
 * one wins, like the web's `cn` (#384). Without this, the order of the compiled
 * stylesheet decides, whatever the order here. So components that accept a
 * `className` must combine it with their own classes through `cx`, never with a
 * template string.
 */
export function cx(...classes: ClassNameValue[]) {
  return merge(classes);
}
