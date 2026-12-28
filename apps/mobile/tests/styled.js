import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { cssToReactNativeRuntime } from "react-native-css-interop/dist/css-to-rn";
import { REM } from "@aresocial/shared/design";
import { injectData } from "react-native-css-interop/dist/runtime/native/styles";
// NativeWind registers React Native's own components at startup, except in tests.
import "react-native-css-interop/dist/runtime/components";

/** The app's stylesheet: `global.css`, built by Tailwind from the classes in `src`. */
export function buildAppCss() {
  return execFileSync(process.execPath, [require.resolve("tailwindcss/lib/cli.js"), "-i", "global.css"], {
    cwd: `${__dirname}/..`,
    env: { ...process.env, NATIVEWIND_OS: "ios" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * Every source file of the app.
 * @returns {{ path: string, source: string }[]}
 */
export function appSources() {
  const root = `${__dirname}/../src`;
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => ({ path: file.replace(/\\/g, "/"), source: readFileSync(`${root}/${file}`, "utf8") }));
}

/**
 * Loads the app's real styles.
 * Ordinary tests have no styles, so a class that does nothing goes unnoticed there.
 * Call it once at the top of a test file, then render as usual.
 */
export function loadAppStyles() {
  injectData(cssToReactNativeRuntime(buildAppCss(), { inlineRem: REM }));
}
