/**
 * Android SDK helpers shared by the scripts in this folder (#289):
 * where the SDK is, how to run adb, and which phones are connected.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

/** The Android SDK: ANDROID_HOME, ANDROID_SDK_ROOT, or Android Studio's default folder. */
export function androidSdkDir() {
  return (
    process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA || homedir(), "Android", "Sdk")
  );
}

/** adb from the Android SDK, or from PATH. */
export function adbPath() {
  const fromSdk = path.join(androidSdkDir(), "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
  return existsSync(fromSdk) ? fromSdk : "adb";
}

/**
 * Runs adb. `error` is set when adb itself can't run (not installed);
 * otherwise `ok` says whether the command succeeded.
 */
export function adb(...args) {
  const result = spawnSync(adbPath(), args, { encoding: "utf8" });
  if (result.error) {
    return { ok: false, out: "", error: `Can't run adb (${result.error.message}). Install "Android SDK Platform-Tools" in Android Studio's SDK Manager.` };
  }
  return { ok: result.status === 0, out: `${result.stdout}${result.stderr}`.trim() };
}

/**
 * Connected devices from `adb devices -l`: { serial, state, model }.
 * state is "device" when ready, "unauthorized" before the phone allows this
 * computer, or "offline". Returns { error } when adb can't run.
 */
export function listDevices() {
  const result = adb("devices", "-l");
  if (result.error) return { error: result.error, devices: [] };
  const devices = result.out
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length >= 2 && !parts[0].startsWith("*"))
    .map(([serial, state, ...info]) => ({
      serial,
      state,
      model: info.find((i) => i.startsWith("model:"))?.slice(6) ?? serial,
    }));
  return { devices };
}

/**
 * Native libraries build under pnpm's long node_modules paths, and the
 * Android SDK's default CMake (3.22) ships a Ninja that loops on paths that
 * long on Windows ("build.ninja still dirty"). Points the native project at
 * the newest CMake installed through the SDK Manager (3.30 or newer handles
 * them). Returns an error message, or null.
 * @param {string} androidDir apps/mobile/android, after `expo prebuild`
 */
export function useNewestCmake(androidDir) {
  const sdkDir = androidSdkDir();
  const cmakeVersions = existsSync(path.join(sdkDir, "cmake"))
    ? readdirSync(path.join(sdkDir, "cmake"))
        .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : [];
  const newestCmake = cmakeVersions.at(-1);
  if (process.platform === "win32" && (!newestCmake || newestCmake.localeCompare("3.30", undefined, { numeric: true }) < 0)) {
    return 'Install CMake 3.30 or newer: Android Studio → SDK Manager → SDK Tools → CMake (tick "Show Package Details").';
  }
  if (newestCmake) {
    const cmakeDir = path.join(sdkDir, "cmake", newestCmake).replaceAll("\\", "/");
    const props = path.join(androidDir, "local.properties");
    const known = existsSync(props) ? readFileSync(props, "utf8") : "";
    const sdkLine = /^sdk\.dir=/m.test(known) ? "" : `sdk.dir=${sdkDir.replaceAll("\\", "/")}\n`;
    appendFileSync(props, `\n${sdkLine}cmake.dir=${cmakeDir}\n`);
    console.log(`Using CMake ${newestCmake}`);
  }
  return null;
}
