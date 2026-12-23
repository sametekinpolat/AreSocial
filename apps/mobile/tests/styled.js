import { execFileSync } from "node:child_process";
import { cssToReactNativeRuntime } from "react-native-css-interop/dist/css-to-rn";
import { injectData } from "react-native-css-interop/dist/runtime/native/styles";
// NativeWind registers React Native's own components at startup, except in tests.
import "react-native-css-interop/dist/runtime/components";

/**
 * Loads the app's real styles: `global.css`, built by Tailwind from the classes in `src`.
 * Ordinary tests have no styles, so a class that does nothing goes unnoticed there.
 * Call it once at the top of a test file, then render as usual.
 */
export function loadAppStyles() {
  const css = execFileSync(process.execPath, [require.resolve("tailwindcss/lib/cli.js"), "-i", "global.css"], {
    cwd: `${__dirname}/..`,
    env: { ...process.env, NATIVEWIND_OS: "ios" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  injectData(cssToReactNativeRuntime(css));
}
