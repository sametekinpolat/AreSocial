/**
 * Builds a signed staging APK on this machine (#249): `build-apk.bat`,
 * `pnpm apk:build`, or `node scripts/build-apk.mjs` from the repository root.
 * Writes apps/mobile/dist/release/aresocial-<version>-<build>.apk.
 *
 * It refuses to build from anything but a clean, up-to-date main, so the
 * build number on the phone matches the one the staging server shows.
 * Pass --skip-git-checks to build the current checkout anyway (the APK is
 * then named ...-dev.apk and is for your own phone only).
 *
 * For testing a branch with Expo's dev server, build the dev app instead:
 * scripts/build-dev-apk.mjs.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { useNewestCmake } from "./lib/android.mjs";
import { readEnvFile } from "./lib/env.mjs";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(repoDir, "apps", "mobile");
const windows = process.platform === "win32";
const skipGitChecks = process.argv.includes("--skip-git-checks");

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function git(...args) {
  return execFileSync("git", args, { cwd: repoDir, encoding: "utf8" }).trim();
}

function run(command, args, cwd, env = process.env) {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit", shell: windows });
  if (result.status !== 0) fail(`${command} failed (exit code ${result.status}).`);
}

/** Gradle properties from ~/.gradle/gradle.properties (or GRADLE_USER_HOME). */
function signingConfigured() {
  const file = path.join(process.env.GRADLE_USER_HOME || path.join(homedir(), ".gradle"), "gradle.properties");
  if (!existsSync(file)) return false;
  const text = readFileSync(file, "utf8");
  return ["STORE_FILE", "STORE_PASSWORD", "KEY_ALIAS", "KEY_PASSWORD"].every((k) =>
    new RegExp(`^\\s*ARESOCIAL_UPLOAD_${k}\\s*=\\s*\\S`, "m").test(text)
  );
}

// 1. The checkout: a clean, up-to-date main.
if (!skipGitChecks) {
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  if (branch !== "main") fail(`You're on "${branch}". Switch to main first (git switch main).`);
  if (git("status", "--porcelain", "--untracked-files=no")) fail("You have uncommitted changes. Commit or stash them first.");
  console.log("Checking that main is up to date…");
  git("fetch", "origin", "main", "--quiet");
  if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) {
    fail("Your main differs from origin/main. Run git pull (and push anything of yours) first.");
  }
}

/** Commits on origin/main, or null when that can't be read. */
function mainBuild() {
  try {
    git("fetch", "origin", "main", "--quiet");
  } catch {
    // Offline: the last known main is close enough.
  }
  try {
    return Number(git("rev-list", "--count", "origin/main"));
  } catch {
    return null;
  }
}

// 2. The signing key: never share a debug-signed APK.
if (!signingConfigured()) {
  fail("The upload key isn't set up. See \"Android builds\" in docs/deployment.md (one-time setup).");
}

// 3. Staging settings, on top of this process's environment. Values already
// in the environment win over apps/mobile/.env, so the local dev URL there
// doesn't leak into the APK.
const stagingEnv = readEnvFile(path.join(mobileDir, ".env.staging"));
if (!stagingEnv.EXPO_PUBLIC_API_URL) fail("EXPO_PUBLIC_API_URL is missing from apps/mobile/.env.staging.");
// APP_VARIANT=release: the AreSocial app itself (app.config.js), not the dev app.
const env = { ...process.env, ...stagingEnv, NODE_ENV: "production", APP_VARIANT: "release" };

const version = JSON.parse(readFileSync(path.join(repoDir, "package.json"), "utf8")).version;
const build = git("rev-list", "--count", "HEAD");
const suffix = skipGitChecks ? "-dev" : "";
// main has merge commits that other branches don't, so their number can be the
// lower one although their code is newer (#432).
const newest = skipGitChecks ? mainBuild() : null;
const tooLow =
  newest !== null && Number(build) < newest
    ? `\n! Build ${build} is below main's ${newest}. Phones that have an APK from main can't install it over that one, and a minimum\n` +
      '  build could refuse it. Merge main into this branch first. See "Build numbers" in docs/deployment.md.'
    : null;
if (tooLow) console.warn(tooLow);
console.log(`\nBuilding AreSocial ${version} (build ${build}) against ${stagingEnv.EXPO_PUBLIC_API_URL}`);

// 4. Dependencies as the lockfile says: after a git pull, node_modules can
// lag behind (a missing Babel preset fails the JS bundle late in the build).
// Plain process.env: NODE_ENV=production would skip the dev dependencies.
run("pnpm", ["install", "--frozen-lockfile"], repoDir);

// 5. A fresh native project (with our signing plugin), then the release build.
// --no-daemon: a running Gradle daemon could keep an older environment.
run("npx", ["expo", "prebuild", "--platform", "android", "--clean", "--no-install"], mobileDir, env);
const cmakeError = useNewestCmake(path.join(mobileDir, "android"));
if (cmakeError) fail(cmakeError);

// By full path: the Windows shell Node starts doesn't look in the current folder.
const androidDir = path.join(mobileDir, "android");
const gradlew = path.join(androidDir, windows ? "gradlew.bat" : "gradlew");
run(windows ? `"${gradlew}"` : gradlew, ["assembleRelease", "--no-daemon"], androidDir, env);

// 5. Copy it out under a name that says what it is.
const apk = path.join(mobileDir, "android/app/build/outputs/apk/release/app-release.apk");
if (!existsSync(apk)) fail(`The build finished, but ${apk} is missing.`);
const distDir = path.join(mobileDir, "dist", "release");
mkdirSync(distDir, { recursive: true });
const target = path.join(distDir, `aresocial-${version}-${build}${suffix}.apk`);
copyFileSync(apk, target);
console.log(`\n✔ ${target}\n`);
if (tooLow) console.warn(tooLow);
else console.log(`Once people can download it: ANDROID_LATEST_BUILD=${build} on the server (docs/deployment.md, "Update or block old builds").\n`);
if (windows) spawnSync("explorer", [distDir]);
