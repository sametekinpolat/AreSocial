import { Image, View } from "react-native";
import { colorFromString, readableForeground } from "@aresocial/shared/design";
import { cx } from "@/lib/cx";
import { Text } from "./text";

const SIZES = { sm: { box: "size-8", text: "text-xs" }, md: { box: "size-10", text: "text-sm" }, lg: { box: "size-16", text: "text-xl" } };

/** A photo, or initials on the person's stable colour (the same colour as on the web). */
export function Avatar({ name, uri, size = "md" }: { name: string; uri?: string | null; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  if (uri) return <Image source={{ uri }} accessibilityLabel={name} className={cx("rounded-chip bg-surface-2", s.box)} />;
  const background = colorFromString(name);
  const initials = name.replace(/^u\//, "").slice(0, 2).toUpperCase();
  return (
    <View
      accessibilityLabel={name}
      className={cx("items-center justify-center rounded-chip", s.box)}
      style={{ backgroundColor: background }}
    >
      <Text className={cx("font-body-bold", s.text)} style={{ color: readableForeground(background) }}>
        {initials}
      </Text>
    </View>
  );
}
