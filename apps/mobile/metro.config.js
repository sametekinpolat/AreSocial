const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

// Expo configures the pnpm monorepo (watch folders, node_modules) itself.
const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, {
  input: "./global.css",
  // The design tokens' `REM`, as on the web; NativeWind's own is 14 (#385).
  // After changing it, clear Metro's cache: `expo start --clear`.
  inlineRem: 16,
});
