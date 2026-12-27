import { Platform } from "react-native";
import Constants from "expo-constants";
import { APP_BUILD_HEADER, APP_PLATFORM_HEADER } from "@aresocial/shared/app-builds";
import { formatBuildLabel } from "@aresocial/shared/format";

/**
 * Where the API lives (#162). Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`
 * (see `.env.example`). Staging APKs get theirs from `.env.staging` through
 * `scripts/build-apk.bat` (#249).
 */
const raw = process.env.EXPO_PUBLIC_API_URL;

export const API_URL = raw?.replace(/\/+$/, "") ?? "";

export const isApiConfigured = API_URL.length > 0;

/** Which build this is, e.g. "0.4.0 (812 · abc1234)", from app.config.js (#249). */
const build = Constants.expoConfig?.extra?.build as
  | { version: string; build: number; commit: string; release?: boolean }
  | undefined;
export const BUILD_LABEL = build ? formatBuildLabel(build) : "dev";
export const BUILD_NUMBER = build?.build ?? null;
/** The AreSocial app itself, not the dev app: only this one is checked for being too old (#432). */
export const IS_RELEASE = build?.release === true;
export const PLATFORM = Platform.OS;

/** Goes with every request to the API, so the server knows which build asks (#432). */
export const BUILD_HEADERS: Record<string, string> = {
  [APP_PLATFORM_HEADER]: PLATFORM,
  ...(BUILD_NUMBER === null ? {} : { [APP_BUILD_HEADER]: String(BUILD_NUMBER) }),
};
