/**
 * App Links and Universal Links (#272): which installed apps may open this
 * site's links. Each deployment (dev, staging, production) signs its app
 * differently (#32, #249), so the values come from its environment:
 *
 * - `ANDROID_APP_PACKAGE`: the Android package, default `org.aresocial.app`.
 * - `ANDROID_CERT_SHA256`: SHA-256 fingerprints of the signing certificates,
 *   comma separated (`AA:BB:…`, as `keytool -list -v` prints them). Add the
 *   Play App Signing key and any local release keystore.
 * - `IOS_APP_IDS`: `TEAMID.bundle.id` values, comma separated.
 *
 * Without fingerprints (or app ids) the file isn't served, so phones keep
 * opening links in the browser.
 */

const DEFAULT_ANDROID_PACKAGE = "org.aresocial.app";

/** Upper-case `AA:BB:…` pairs; anything that isn't a 32-byte fingerprint is dropped. */
export function parseFingerprints(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase().replace(/[^0-9A-F]/g, ""))
    .filter((hex) => hex.length === 64)
    .map((hex) => hex.match(/../g)!.join(":"));
}

const list = (raw: string | undefined) =>
  (raw ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

/** `/.well-known/assetlinks.json`, or null when no fingerprint is set. */
export function androidAssetLinks(env: Record<string, string | undefined> = process.env) {
  const fingerprints = parseFingerprints(env.ANDROID_CERT_SHA256);
  if (!fingerprints.length) return null;
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: env.ANDROID_APP_PACKAGE?.trim() || DEFAULT_ANDROID_PACKAGE,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

/**
 * Paths the app opens itself. Everything else, like the API, sign-in by a
 * provider and the moderation tools, stays on the website.
 */
export const APP_LINK_PATHS = [
  "/",
  "/communities",
  "/communities/*",
  "/posts/*",
  "/u/*",
  "/search",
  "/notifications",
  "/messages",
  "/messages/*",
  "/saved",
  "/profile",
  "/settings",
  "/settings/*",
  // Email links (#272): the app asks for a button press before using them.
  "/verify",
  "/reset-password",
  "/confirm-email",
  "/verify-staff",
] as const;

/** `/.well-known/apple-app-site-association`, or null when no app id is set. */
export function appleAppSiteAssociation(env: Record<string, string | undefined> = process.env) {
  const appIDs = list(env.IOS_APP_IDS);
  if (!appIDs.length) return null;
  return {
    applinks: {
      details: [{ appIDs, components: APP_LINK_PATHS.map((path) => ({ "/": path })) }],
    },
  };
}
