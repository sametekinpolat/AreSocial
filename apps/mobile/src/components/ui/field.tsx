import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text";

/** A label, the control, then a hint or an error, like the web's <Field>. */
export function Field({
  label,
  hint,
  error,
  children,
  nativeID,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  /** Ties the label to the control for screen readers (`accessibilityLabelledBy`). */
  nativeID?: string;
}) {
  return (
    <View className="gap-1.5">
      <Text variant="label" nativeID={nativeID}>
        {label}
      </Text>
      {children}
      {error ? (
        <Text variant="small" className="text-danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        typeof hint === "string" ? <Text variant="small">{hint}</Text> : hint
      ) : null}
    </View>
  );
}
