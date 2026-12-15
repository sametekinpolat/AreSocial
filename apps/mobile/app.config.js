// @ts-check
const { execSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");

/**
 * Versions (#249). The version is set by hand in the root package.json, the
 * one place for web and mobile (`scripts/bump-version.bat`). The build
 * number is the commit count, so it only ever goes up and Android installs
 * a new APK over the old one. Everything else stays in app.json.
 *
 * Plain JavaScript: Expo runs it in Node, and the app's TypeScript setup
 * has no Node types.
 */

/** @param {string} args @param {string} fallback */
function git(args, fallback) {
  try {
    return execSync(`git ${args}`, { cwd: __dirname, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return fallback;
  }
}

const version = JSON.parse(readFileSync(path.join(__dirname, "../../package.json"), "utf8")).version;
const build = Number(git("rev-list --count HEAD", "1"));
const commit = git("rev-parse --short=7 HEAD", "local");

/** @param {import("expo/config").ConfigContext} context @returns {import("expo/config").ExpoConfig} */
module.exports = ({ config }) => ({
  .../** @type {import("expo/config").ExpoConfig} */ (config),
  version,
  android: { ...config.android, versionCode: build },
  ios: { ...config.ios, buildNumber: String(build) },
  extra: { ...config.extra, build: { version, build, commit } },
});
