import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  BookOpen,
  Briefcase,
  FlaskConical,
  GraduationCap,
  Heart,
  Landmark,
  Palette,
  Shield,
  Sparkles,
  Star,
  Wrench,
  type LucideIcon,
} from "lucide-react-native";
import type { BadgeDisplay, BadgeIcon } from "@aresocial/shared/badges";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { softBg, softText, toneRole } from "./tones";

/** The kit's icon for each badge icon name (#138), the same as the web's. */
export const BADGE_ICON_COMPONENTS: Record<BadgeIcon, LucideIcon> = {
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
  flask: FlaskConical,
  briefcase: Briefcase,
  landmark: Landmark,
  sparkles: Sparkles,
  star: Star,
  heart: Heart,
  wrench: Wrench,
  palette: Palette,
  shield: Shield,
};

/**
 * A user's badge (#138, #304), like the web's <UserBadge>. Display only.
 * `inline`: an icon next to a name. `full`: icon and name, for profiles.
 * Pressing it opens a sheet with the description; screen readers get the
 * name and description from its label.
 */
export function UserBadge({
  badge,
  variant = "inline",
  className,
}: {
  badge: Pick<BadgeDisplay, "name" | "description" | "icon" | "color">;
  variant?: "inline" | "full";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const Icon = BADGE_ICON_COMPONENTS[badge.icon] ?? Star;
  const iconColor = colors[toneRole[badge.color]];
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${badge.name}: ${badge.description}`}
        accessibilityHint="Shows what this badge means"
        onPress={() => setOpen(true)}
        hitSlop={variant === "inline" ? 8 : undefined}
        testID="user-badge"
        className={cx(
          "flex-row items-center justify-center rounded-chip active:opacity-80",
          softBg[badge.color],
          variant === "inline" ? "h-[18px] w-[18px]" : "h-7 gap-1 self-start px-2.5",
          className
        )}
      >
        <Icon size={variant === "inline" ? 12 : 14} color={iconColor} strokeWidth={2.4} />
        {variant === "full" && <Text className={cx("font-body-semibold text-xs", softText[badge.color])}>{badge.name}</Text>}
      </Pressable>
      {/* Mounted only once opened, so long lists of names don't each carry a modal. */}
      {open && (
        <Sheet open onClose={() => setOpen(false)} title={badge.name}>
          <View className="flex-row items-start gap-3">
            <View className={cx("h-9 w-9 items-center justify-center rounded-full", softBg[badge.color])}>
              <Icon size={18} color={iconColor} strokeWidth={2.4} />
            </View>
            <Text variant="muted" className="flex-1">
              {badge.description}
            </Text>
          </View>
        </Sheet>
      )}
    </>
  );
}
