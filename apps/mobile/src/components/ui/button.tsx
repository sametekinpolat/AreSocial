import type { ComponentRef, ReactNode, Ref } from "react";
import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";

/**
 * AreSocial button, like the web's: pill shaped, and `primary` follows the
 * current tint, so inside a <CommunityTheme> it takes that community's colour.
 */
const VARIANTS = {
  primary: { box: "bg-tint", text: "text-tint-fg", icon: "tint-fg" },
  accent: { box: "bg-accent-fill", text: "text-accent-fill-fg", icon: "accent-fg" },
  event: { box: "bg-event", text: "text-event-fg", icon: "event-fg" },
  soft: { box: "bg-tint-soft", text: "text-tint-text", icon: "tint-text" },
  outline: { box: "border border-line-strong bg-surface", text: "text-fg", icon: "fg" },
  ghost: { box: "", text: "text-fg-muted", icon: "fg-muted" },
  danger: { box: "bg-danger-soft", text: "text-danger", icon: "danger" },
  link: { box: "px-0", text: "text-tint-text", icon: "tint-text" },
} as const;

const SIZES = {
  sm: { box: "h-9 px-3.5 gap-1.5", text: "text-sm", icon: 16 },
  md: { box: "h-11 px-5 gap-2", text: "text-[15px]", icon: 18 },
  lg: { box: "h-13 px-6 gap-2", text: "text-base", icon: 20 },
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

type ButtonProps = Omit<PressableProps, "children"> & {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
  /** Full width. */
  block?: boolean;
  loading?: boolean;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

export function Button({
  variant = "primary",
  size = "md",
  block,
  loading,
  icon: Icon,
  disabled,
  className,
  children,
  ref,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const v = VARIANTS[variant];
  const s = SIZES[size];
  const inactive = disabled || loading;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      // Only when inactive: Pressable's own `disabled`, even false, overrides
      // an accessibilityState a caller passes (a button that looks disabled
      // but explains why when tapped, like Message on profiles).
      disabled={inactive || undefined}
      // 44 high to the touch (#385); the other sizes already are.
      hitSlop={size === "sm" ? 4 : undefined}
      className={cx(
        "flex-row items-center justify-center rounded-chip active:opacity-80",
        v.box,
        s.box,
        block && "w-full",
        inactive && "opacity-45",
        className
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[v.icon]} />
      ) : (
        Icon && <Icon size={s.icon} color={colors[v.icon]} strokeWidth={2.25} />
      )}
      {typeof children === "string" ? (
        <Text className={cx("font-body-semibold", v.text, s.text)} numberOfLines={1}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}
