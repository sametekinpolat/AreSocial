import Constants from "expo-constants";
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
const build = Constants.expoConfig?.extra?.build as { version: string; build: number; commit: string } | undefined;
export const BUILD_LABEL = build ? formatBuildLabel(build) : "dev";
