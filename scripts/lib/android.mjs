/**
 * Android SDK helpers shared by the scripts in this folder (#289):
 * where the SDK is, how to run adb, and which phones are connected.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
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
