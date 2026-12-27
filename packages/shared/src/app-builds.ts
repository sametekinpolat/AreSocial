/**
 * Which app builds still work (#432). APKs are installed by hand, so a phone
 * keeps its build until its owner installs a new one. The app sends its build
 * with every request, and the server says in `GET /api/v1/config` which one is
 * the newest and which is the oldest that still works.
 *
 * Not a security measure: anyone can send any number. A hole in the server is
 * always fixed on the server.
 */

/** The app's build number (the commit count, #249), such as `964`. */
export const APP_BUILD_HEADER = "x-app-build";
/** `android` or `ios`. */
export const APP_PLATFORM_HEADER = "x-app-platform";

export type AppPlatform = "android" | "ios";

export type BuildLimits = {
  /** Older builds are refused. Null: every build works. */
  min: number | null;
  /** The newest build people can install. */
  latest: number;
  /** Where to get it: a shared folder now, a store page later. */
  downloadUrl: string;
};

/** Per platform; one that isn't listed has no check. */
export type AppBuilds = Partial<Record<AppPlatform, BuildLimits>>;

export type BuildStatus = "ok" | "update-available" | "update-required";

/** What people read when their build is refused. */
export const UPDATE_REQUIRED_MESSAGE = "This version of AreSocial no longer works. Update the app to continue.";

/** Android's highest version code; iOS builds use the same number. */
const MAX_BUILD = 2_100_000_000;

const isBuild = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0 && (value as number) <= MAX_BUILD;

/** A build number from a header or a setting; null when it isn't one. */
export function parseBuild(value: string | null | undefined): number | null {
  const text = value?.trim() ?? "";
  if (!/^\d{1,10}$/.test(text)) return null;
  const build = Number(text);
  return isBuild(build) ? build : null;
}

/** Why these limits can't be used, or null. Wrong limits must never lock anyone out. */
export function limitsProblem({ min, latest, downloadUrl }: BuildLimits): string | null {
  if (!isBuild(latest)) return "the latest build isn't a build number";
  if (min !== null && !isBuild(min)) return "the minimum build isn't a build number";
  if (min !== null && min > latest) return "the minimum build is above the latest one";
  if (typeof downloadUrl !== "string" || !/^https:\/\/[^\s/?#]+/i.test(downloadUrl)) return "the download address isn't an https link";
  return null;
}

/**
 * Whether `build` still works. A build that doesn't say its number (null) is
 * from before the check, so it counts as the oldest.
 */
export function buildStatus(build: number | null, limits: BuildLimits | null | undefined): BuildStatus {
  // An older server sends no `min` at all.
  if (!limits || limitsProblem({ ...limits, min: limits.min ?? null })) return "ok";
  if (limits.min && (build ?? 0) < limits.min) return "update-required";
  return (build ?? 0) < limits.latest ? "update-available" : "ok";
}
