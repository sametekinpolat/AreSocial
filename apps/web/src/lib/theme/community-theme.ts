import type { CSSProperties } from "react";
import { readableForeground } from "@aresocial/shared/design";

/**
 * Community colours live in `@aresocial/shared/design` so the web and the
 * mobile app give a community the same colour (#162).
 */
export {
  COMMUNITY_SWATCHES,
  colorFromString,
  isHexColor,
  readableForeground,
  resolveCommunityColor,
} from "@aresocial/shared/design";

/** Inline style that scopes the tint roles to one community. */
export function communityThemeStyle(color: string): CSSProperties {
  return {
    "--community": color,
    "--community-fg": readableForeground(color),
  } as CSSProperties;
}
