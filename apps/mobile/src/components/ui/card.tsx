import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";

export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return <View className={cx("rounded-card border border-line bg-surface p-4", className)} {...props} />;
}

/** A card with a title, an optional icon and description, like the web's <SectionCard>. */
export function SectionCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { colors } = useTheme();
  return (
    <Card className={cx("gap-4", className)}>
      <View className="flex-row items-start gap-3">
        {Icon && (
          <View className="size-10 items-center justify-center rounded-control bg-tint-soft">
            <Icon size={20} color={colors["tint-text"]} />
          </View>
        )}
        <View className="flex-1 gap-0.5">
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          {description && <Text variant="small">{description}</Text>}
        </View>
        {action}
      </View>
      {children}
    </Card>
  );
}
