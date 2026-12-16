/**
 * Installs the newest APK from dist/ on a phone over USB (#249):
 * `install-apk.bat`, or `node scripts/install-apk.mjs` from apps/mobile.
 *
 * Needs USB debugging on the phone (Settings → About phone → tap "Build
 * number" 7 times, then Developer options → USB debugging) and the phone
 * plugged in. Keeps the app's data: a newer APK installs over the old one.
 *
 *   --file <apk>   install that APK instead of the newest
 *   --replace      uninstall first. Needed once when the phone has a build
 *                  signed with another key (e.g. a dev build from
 *                  `expo run:android`); signs you out of the app.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const PACKAGE = "com.aresocial.app";
const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const replace = args.includes("--replace");
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : undefined;

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

/** adb from the Android SDK, or from PATH. */
function findAdb() {
  const sdk =
    process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA || homedir(), "Android", "Sdk");
  const fromSdk = path.join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
  return existsSync(fromSdk) ? fromSdk : "adb";
}

const adbPath = findAdb();
function adb(...adbArgs) {
  const result = spawnSync(adbPath, adbArgs, { encoding: "utf8" });
  if (result.error) fail(`Can't run adb (${result.error.message}). Install "Android SDK Platform-Tools" in Android Studio's SDK Manager.`);
  return { ok: result.status === 0, out: `${result.stdout}${result.stderr}`.trim() };
}

// 1. Which APK: the newest in dist/, unless --file says otherwise.
let apk = fileArg && path.resolve(fileArg);
if (!apk) {
  const dist = path.join(mobileDir, "dist");
  const apks = existsSync(dist)
    ? readdirSync(dist)
        .filter((f) => f.endsWith(".apk"))
        .map((f) => path.join(dist, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  apk = apks[0];
  if (!apk) fail("No APK in apps/mobile/dist yet. Build one first with build-apk.bat.");
}
if (!existsSync(apk)) fail(`No such file: ${apk}`);

// 2. Which phone: exactly one, authorised.
const devices = adb("devices", "-l")
  .out.split(/\r?\n/)
  .slice(1)
  .map((line) => line.trim().split(/\s+/))
  .filter((parts) => parts.length >= 2);
if (devices.length === 0) {
  fail("No phone found. Plug it in with USB debugging on (see the top of this script) and try again.");
}
const unauthorised = devices.filter(([, state]) => state === "unauthorized");
if (unauthorised.length) fail('The phone hasn\'t allowed this computer yet: unlock it and tap "Allow" on the USB debugging prompt.');
let ready = devices.filter(([, state]) => state === "device");
if (ready.length === 0) fail(`The phone isn't ready (${devices.map(([, s]) => s).join(", ")}). Reconnect it and try again.`);
if (ready.length > 1) {
  console.log("More than one device is connected:");
  ready.forEach(([serial, , ...info], i) => console.log(`  ${i + 1}. ${serial} ${info.join(" ")}`));
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const choice = Number(await rl.question("Install on which one? "));
  rl.close();
  if (!ready[choice - 1]) fail("Nothing installed.");
  ready = [ready[choice - 1]];
}
const [serial, , ...info] = ready[0];
const model = info.find((i) => i.startsWith("model:"))?.slice(6) ?? serial;

// 3. Install, keeping the app's data.
console.log(`\nInstalling ${path.basename(apk)} on ${model}…`);
if (replace) {
  console.log(`Removing the installed ${PACKAGE} first (--replace).`);
  adb("-s", serial, "uninstall", PACKAGE);
}
const install = adb("-s", serial, "install", "-r", apk);
if (!install.ok) {
  if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(install.out)) {
    fail(
      "The phone has AreSocial signed with a different key (often a dev build from expo run:android).\n" +
        "  Run install-apk.bat --replace to remove it first. That signs you out of the app on that phone."
    );
  }
  if (/INSTALL_FAILED_VERSION_DOWNGRADE/i.test(install.out)) {
    fail("The phone already has a newer build. Use --replace to install this older one anyway.");
  }
  fail(`adb couldn't install it:\n${install.out}`);
}
console.log(`\n✔ Installed on ${model}. Open AreSocial on the phone.\n`);
