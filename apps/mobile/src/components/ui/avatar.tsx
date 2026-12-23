import "@/lib/nativewind";
import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { colorFromString, readableForeground } from "@aresocial/shared/design";
import { initialsFrom } from "@aresocial/shared/format";
import { cx } from "@/lib/cx";
import { mediaUrl } from "@/lib/media";
import { Text } from "./text";

const SIZES = {
  xs: { box: "size-6", text: "text-[10px]", squircle: "rounded-[8px]" },
  sm: { box: "size-8", text: "text-xs", squircle: "rounded-[10px]" },
  md: { box: "size-10", text: "text-sm", squircle: "rounded-[12px]" },
  lg: { box: "size-16", text: "text-xl", squircle: "rounded-[20px]" },
  xl: { box: "size-20", text: "text-2xl", squircle: "rounded-[24px]" },
};

/**
 * A photo, or initials on a stable colour (the same colour as on the web).
 * A photo that can't be loaded falls back to the initials.
 * People are round; communities are squircles in their own colour.
 */
export function Avatar({
  name,
  uri,
  size = "md",
  shape = "circle",
  color,
  className,
}: {
  name: string;
  uri?: string | null;
  size?: keyof typeof SIZES;
  shape?: "circle" | "squircle";
  /** Background behind the initials; defaults to the name's stable colour. */
  color?: string;
  className?: string;
}) {
  // The address that failed, not a flag: a new photo is tried again.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const s = SIZES[size];
  const radius = shape === "circle" ? "rounded-chip" : s.squircle;
  if (uri && uri !== failedUri) {
    return (
      <Image
        source={{ uri: mediaUrl(uri) }}
        // Lists reuse rows: never show the previous person's photo while this one loads.
        recyclingKey={uri}
        onError={() => setFailedUri(uri)}
        accessibilityLabel={name}
        contentFit="cover"
        className={cx("bg-surface-2", s.box, radius, className)}
        style={{ overflow: "hidden" }}
      />
    );
  }
  const background = color ?? colorFromString(name);
  return (
    <View
      accessible
      accessibilityLabel={name}
      className={cx("items-center justify-center", s.box, radius, className)}
      style={{ backgroundColor: background }}
    >
      <Text className={cx("font-body-bold", s.text)} style={{ color: readableForeground(background) }}>
        {initialsFrom(name)}
      </Text>
    </View>
  );
}
