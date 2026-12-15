/**
 * Signs release builds with our own upload key (#249) instead of the debug
 * key Expo's template uses. `expo prebuild --clean` rewrites android/, so
 * the change has to come from this plugin.
 *
 * The key stays outside the repo. Its location and passwords come from
 * Gradle properties, normally in ~/.gradle/gradle.properties:
 *   ARESOCIAL_UPLOAD_STORE_FILE, ARESOCIAL_UPLOAD_STORE_PASSWORD,
 *   ARESOCIAL_UPLOAD_KEY_ALIAS, ARESOCIAL_UPLOAD_KEY_PASSWORD
 * Without them a release build keeps the debug key, which is fine on your
 * own phone but must never be shared (scripts/build-apk.mjs refuses).
 */
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// aresocial-release-signing";

const RELEASE_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('ARESOCIAL_UPLOAD_STORE_FILE')) {
                storeFile file(ARESOCIAL_UPLOAD_STORE_FILE)
                storePassword ARESOCIAL_UPLOAD_STORE_PASSWORD
                keyAlias ARESOCIAL_UPLOAD_KEY_ALIAS
                keyPassword ARESOCIAL_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SIGNING =
  "signingConfig project.hasProperty('ARESOCIAL_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function addReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;
  const withConfig = gradle.replace(/signingConfigs\s*\{/, (match) => match + RELEASE_CONFIG);
  // The release build type's own `signingConfig signingConfigs.debug`.
  const withSigning = withConfig.replace(
    /(release\s*\{[^{}]*?)signingConfig signingConfigs\.debug/,
    (_match, before) => before + RELEASE_SIGNING
  );
  if (withConfig === gradle || withSigning === withConfig) {
    throw new Error("with-release-signing: app/build.gradle no longer looks as expected. Update the plugin.");
  }
  return withSigning;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = addReleaseSigning(mod.modResults.contents);
    return mod;
  });
};
module.exports.addReleaseSigning = addReleaseSigning;
