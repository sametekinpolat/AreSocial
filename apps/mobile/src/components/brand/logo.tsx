import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { BRAND } from "@aresocial/shared/design";
import { Text } from "@/components/ui";

/**
 * The AreSocial mark, as on the web: a speech bubble in the brand spectrum
 * with a zest "spark". The fixed white and ink strokes match the web's SVG.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  const gradientId = `are-spectrum-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessible={false}>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={BRAND.aqua} />
          <Stop offset="0.45" stopColor={BRAND.sky} />
          <Stop offset="1" stopColor={BRAND.iris} />
        </LinearGradient>
      </Defs>
      <Path
        d="M20 3.5c9.4 0 16.5 6.6 16.5 15s-7.1 15-16.5 15c-1.9 0-3.7-.3-5.4-.8L7 36.2c-.9.4-1.8-.4-1.5-1.3l1.9-6.1C5 26.1 3.5 22.5 3.5 18.5c0-8.4 7.1-15 16.5-15Z"
        fill={`url(#${gradientId})`}
      />
      <Path
        d="M14.2 24.6 19 12.3c.3-.8 1.5-.8 1.9 0l4.8 12.3M16 20.1h8"
        fill="none"
        stroke="#fff"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={33} cy={7} r={4.2} fill={BRAND.zest} stroke="#101a2d" strokeWidth={1.4} />
    </Svg>
  );
}

/** Mark and wordmark, for the top bar and the sidebar. */
export function Logo() {
  return (
    <View className="flex-row items-center gap-2" accessible accessibilityLabel="AreSocial">
      <LogoMark />
      {/* The web fills "social" with the spectrum gradient; the tint text colour stands in for it. */}
      <Text className="font-display text-[22px] leading-none tracking-tight text-fg">
        are
        <Text className="font-display text-[22px] leading-none tracking-tight text-tint-text">social</Text>
      </Text>
    </View>
  );
}
