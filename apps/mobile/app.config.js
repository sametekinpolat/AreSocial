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

/**
 * Two apps. The staging APK (`scripts/build-apk.mjs` sets APP_VARIANT=release)
 * is AreSocial, org.aresocial.app. Everything else (the dev client from
 * `scripts/build-dev-apk.mjs`, `expo run:android`, Expo's dev server) is
 * "AreSocial Dev", org.aresocial.app.dev, with its own aresocial-dev://
 * scheme, so both install side by side and the dev server's QR code opens
 * the dev app. Only the staging app claims the website's links.
 */
const release = process.env.APP_VARIANT === "release";
const PACKAGE = release ? "org.aresocial.app" : "org.aresocial.app.dev";

/**
 * App Links (#272): the site's https links open in the app. The host is the
 * API's (the web app serves both), so only builds with an https
 * EXPO_PUBLIC_API_URL claim it; local builds keep the aresocial:// scheme.
 * The paths match APP_LINK_PATHS in apps/web/src/lib/app-links.ts.
 */
function appLinkHost() {
  const match = /^https:\/\/([^/:?#]+)/i.exec(process.env.EXPO_PUBLIC_API_URL ?? "");
  return match ? match[1].toLowerCase() : null;
}

const LINK_PREFIXES = ["/communities", "/posts/", "/u/", "/search", "/notifications", "/saved", "/profile", "/settings", "/messages"];
/** Email links the app opens itself, matched exactly (`/verify` must not catch `/verify-email`). */
const LINK_PATHS = ["/", "/verify", "/reset-password", "/confirm-email", "/verify-staff"];

/** @param {string} host */
function androidIntentFilters(host) {
  return [
    {
      action: "VIEW",
      autoVerify: true,
      category: ["BROWSABLE", "DEFAULT"],
      data: [
        ...LINK_PATHS.map((path) => ({ scheme: "https", host, path })),
        ...LINK_PREFIXES.map((pathPrefix) => ({ scheme: "https", host, pathPrefix })),
      ],
    },
  ];
}

/**
 * Push notifications (#273). The Expo push token needs the EAS project id
 * (EXPO_PUBLIC_EAS_PROJECT_ID; without it the app says pushes aren't
 * available). Android delivers them through Firebase: point
 * GOOGLE_SERVICES_FILE at the project's google-services.json (#32).
 */
const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || undefined;
const googleServicesFile = firebaseFileFor(PACKAGE);

/**
 * GOOGLE_SERVICES_FILE, when it has an Android app for this package: the
 * build fails on one without. Add org.aresocial.app.dev as an Android app in
 * the Firebase project and download the file again to get pushes in the dev
 * app; until then it builds without them.
 * @param {string} pkg
 */
function firebaseFileFor(pkg) {
  const file = process.env.GOOGLE_SERVICES_FILE;
  if (!file) return undefined;
  try {
    const clients = JSON.parse(readFileSync(path.resolve(__dirname, file), "utf8")).client ?? [];
    const has = clients.some((/** @type {any} */ c) => c?.client_info?.android_client_info?.package_name === pkg);
    if (!has) console.warn(`GOOGLE_SERVICES_FILE has no Android app for ${pkg}: building without pushes.`);
    return has ? file : undefined;
  } catch {
    return file;
  }
}

/** @param {import("expo/config").ConfigContext} context @returns {import("expo/config").ExpoConfig} */
module.exports = ({ config }) => {
  const host = release ? appLinkHost() : null;
  return {
    .../** @type {import("expo/config").ExpoConfig} */ (config),
    ...(!release && { name: "AreSocial Dev", scheme: "aresocial-dev" }),
    version,
    android: {
      ...config.android,
      package: PACKAGE,
      versionCode: build,
      ...(host && { intentFilters: androidIntentFilters(host) }),
      ...(googleServicesFile && { googleServicesFile }),
    },
    ios: { ...config.ios, buildNumber: String(build), ...(host && { associatedDomains: [`applinks:${host}`] }) },
    extra: {
      ...config.extra,
      // release: the app checks whether it is too old (#432); the dev app never does.
      build: { version, build, commit, release },
      ...(easProjectId && { eas: { projectId: easProjectId } }),
      // Android can't get a push token without Firebase: the app hides pushes then.
      push: { firebase: !!googleServicesFile },
    },
  };
};
