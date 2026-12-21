/**
 * Installs the newest staging APK from dist/release on a phone over USB (#249):
 * `install-apk.bat`, `pnpm apk:install`, or `node scripts/install-apk.mjs`
 * from the repository root.
 *
 * Needs USB debugging on the phone (Settings → About phone → tap "Build
 * number" 7 times, then Developer options → USB debugging) and the phone
 * plugged in. Keeps the app's data: a newer APK installs over the old one.
 *
 *   --dev          the newest dev app APK from dist/dev instead (build-dev-apk)
 *   --file <apk>   install that APK instead of the newest
 *   --replace      uninstall first. Needed once when the phone has a build
 *                  signed with another key; signs you out of the app.
 *
 * Dev app APKs (aresocial-dev-…, from build-dev-apk) install as
 * "AreSocial Dev", next to the staging app.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { adb as runAdb, listDevices } from "./lib/android.mjs";

const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/mobile");
const args = process.argv.slice(2);
const replace = args.includes("--replace");
const devFolder = args.includes("--dev");
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : undefined;

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function adb(...adbArgs) {
  const result = runAdb(...adbArgs);
  if (result.error) fail(result.error);
  return result;
}

// 1. Which APK: the newest in dist/release (dist/dev with --dev), unless --file says otherwise.
let apk = fileArg && path.resolve(fileArg);
if (!apk) {
  const dist = path.join(mobileDir, "dist", devFolder ? "dev" : "release");
  const apks = existsSync(dist)
    ? readdirSync(dist)
        .filter((f) => f.endsWith(".apk"))
        .map((f) => path.join(dist, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  apk = apks[0];
  if (!apk) fail(`No APK in ${dist} yet. Build one first with ${devFolder ? "build-dev-apk.bat" : "build-apk.bat"}.`);
}
if (!existsSync(apk)) fail(`No such file: ${apk}`);
// The dev app (build-dev-apk.mjs) is a separate app next to the staging one.
const dev = path.basename(apk).startsWith("aresocial-dev-");
const PACKAGE = dev ? "com.aresocial.app.dev" : "com.aresocial.app";
const APP = dev ? "AreSocial Dev" : "AreSocial";

// 2. Which phone: exactly one, authorised.
const { devices, error } = listDevices();
if (error) fail(error);
if (devices.length === 0) {
  fail("No phone found. Plug it in with USB debugging on (see the top of this script) and try again.");
}
if (devices.some((d) => d.state === "unauthorized")) {
  fail('The phone hasn\'t allowed this computer yet: unlock it and tap "Allow" on the USB debugging prompt.');
}
let ready = devices.filter((d) => d.state === "device");
if (ready.length === 0) fail(`The phone isn't ready (${devices.map((d) => d.state).join(", ")}). Reconnect it and try again.`);
if (ready.length > 1) {
  console.log("More than one device is connected:");
  ready.forEach((d, i) => console.log(`  ${i + 1}. ${d.serial} ${d.model}`));
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const choice = Number(await rl.question("Install on which one? "));
  rl.close();
  if (!ready[choice - 1]) fail("Nothing installed.");
  ready = [ready[choice - 1]];
}
const { serial, model } = ready[0];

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
      `The phone has ${APP} signed with a different key.\n` +
        "  Run install-apk.bat --replace to remove it first. That signs you out of the app on that phone."
    );
  }
  if (/INSTALL_FAILED_VERSION_DOWNGRADE/i.test(install.out)) {
    fail("The phone already has a newer build. Use --replace to install this older one anyway.");
  }
  fail(`adb couldn't install it:\n${install.out}`);
}
console.log(`\n✔ Installed on ${model}. Open ${APP} on the phone.\n`);
