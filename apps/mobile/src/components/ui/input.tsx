import { useState, type ComponentRef, type Ref } from "react";
import { TextInput, type TextInputProps } from "react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";

/** Text field with the kit's border, radius and focus colour. */
export function Input({
  invalid,
  className,
  onFocus,
  onBlur,
  editable = true,
  ref,
  ...props
}: TextInputProps & { invalid?: boolean; className?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      editable={editable}
      placeholderTextColor={colors["fg-subtle"]}
      selectionColor={colors.tint}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      className={cx(
        "h-12 rounded-control border bg-surface px-4 font-body text-[15px] text-fg",
        invalid ? "border-danger" : focused ? "border-tint" : "border-line-strong",
        !editable && "opacity-60",
        className
      )}
      {...props}
    />
  );
}
