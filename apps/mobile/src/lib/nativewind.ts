import { Image } from "expo-image";
import { cssInterop } from "nativewind";

/**
 * NativeWind turns `className` into styles only for the components it knows:
 * React Native's own. Others ignore their classes silently, so register them here (#386).
 */
cssInterop(Image, { className: "style" });
