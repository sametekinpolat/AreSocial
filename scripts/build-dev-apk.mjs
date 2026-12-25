/**
 * Builds the dev app ("AreSocial Dev") from the branch you're on, for
 * testing with Expo's dev server: `build-dev-apk.bat`, `pnpm apk:build-dev`,
 * or `node scripts/build-dev-apk.mjs` from the repository root.
 * Writes apps/mobile/dist/dev/aresocial-dev-<branch>-<commit>.apk.
 *
 * It's a dev client: it holds no app code of its own. Start the dev server
 * (dev.bat --no-update, or `pnpm --filter @aresocial/mobile start`) and scan
 * its QR code, or pick the server in the app. It installs next to the
 * staging app (its id is org.aresocial.app.dev, see app.config.js) and is
 * signed with the debug key, so it never needs the upload key.
 *
 * Rebuild it only when native code changes: a new or updated native package,
 * or app.json / app.config.js. Code changes reach it through the dev server.
 *
 *   --install   install it on the phone plugged in over USB afterwards
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { useNewestCmake } from "./lib/android.mjs";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(repoDir, "apps", "mobile");
const windows = process.platform === "win32";
const args = process.argv.slice(2);
const install = args.includes("--install");

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const unknown = args.filter((a) => a !== "--install");
if (unknown.length) fail(`Unknown option ${unknown.join(" ")}. Options: --install.`);

function git(...gitArgs) {
  return execFileSync("git", gitArgs, { cwd: repoDir, encoding: "utf8" }).trim();
}

function run(command, commandArgs, cwd, env = process.env) {
  console.log(`\n> ${command} ${commandArgs.join(" ")}`);
  const result = spawnSync(command, commandArgs, { cwd, env, stdio: "inherit", shell: windows });
  if (result.status !== 0) fail(`${command} failed (exit code ${result.status}).`);
}

// 1. The checkout as it is: any branch, uncommitted changes included.
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
const commit = git("rev-parse", "--short=7", "HEAD");
const changed = git("status", "--porcelain", "--untracked-files=no") !== "";
console.log(`\nBuilding AreSocial Dev from ${branch} at ${commit}${changed ? ", with uncommitted changes" : ""}`);

// 2. The dev app, never the staging one: no APP_VARIANT. NODE_ENV stays
// unset too, as for `expo run:android`.
const env = { ...process.env };
delete env.APP_VARIANT;
delete env.NODE_ENV;

// 3. Dependencies as the lockfile says, then a fresh native project and the
// debug build. --no-daemon: a running Gradle daemon could keep an older environment.
run("pnpm", ["install", "--frozen-lockfile"], repoDir);
run("npx", ["expo", "prebuild", "--platform", "android", "--clean", "--no-install"], mobileDir, env);
const androidDir = path.join(mobileDir, "android");
const cmakeError = useNewestCmake(androidDir);
if (cmakeError) fail(cmakeError);
// By full path: the Windows shell Node starts doesn't look in the current folder.
const gradlew = path.join(androidDir, windows ? "gradlew.bat" : "gradlew");
run(windows ? `"${gradlew}"` : gradlew, ["assembleDebug", "--no-daemon"], androidDir, env);

// 4. Copy it out under a name that says what it is.
const apk = path.join(androidDir, "app/build/outputs/apk/debug/app-debug.apk");
if (!existsSync(apk)) fail(`The build finished, but ${apk} is missing.`);
const distDir = path.join(mobileDir, "dist", "dev");
mkdirSync(distDir, { recursive: true });
const slug = branch.replace(/[^A-Za-z0-9._-]+/g, "-");
const target = path.join(distDir, `aresocial-dev-${slug}-${commit}.apk`);
copyFileSync(apk, target);
console.log(`\n✔ ${target}\n`);

if (install) run("node", [path.join(repoDir, "scripts", "install-apk.mjs"), "--file", target], repoDir);
else if (windows) spawnSync("explorer", [distDir]);
