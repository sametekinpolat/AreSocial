import {
  APP_BUILD_HEADER,
  APP_PLATFORM_HEADER,
  buildStatus,
  limitsProblem,
  parseBuild,
  type AppBuilds,
  type BuildLimits,
} from "@aresocial/shared/app-builds";

type Env = Record<string, string | undefined>;

/** Settings already reported, so a mistake is logged once and not with every request. */
let reported = "";

/**
 * Which app builds work (#432), from ANDROID_MIN_BUILD, ANDROID_LATEST_BUILD
 * and ANDROID_DOWNLOAD_URL. Without them there is no check. A mistake in them
 * is logged and turns the check off: it must not lock people out, or stop the
 * server from starting, because a rollback would read the same settings.
 * How to use them: docs/deployment.md, "Android builds".
 */
export function appBuilds(env: Env = process.env): AppBuilds {
  const [min, latest, downloadUrl] = [env.ANDROID_MIN_BUILD, env.ANDROID_LATEST_BUILD, env.ANDROID_DOWNLOAD_URL].map((v) => v?.trim() ?? "");
  if (!min && !latest && !downloadUrl) return {};
  // NaN for what isn't a build number, so the check below says so.
  const number = (text: string) => parseBuild(text) ?? NaN;
  const android: BuildLimits = { min: min ? number(min) : null, latest: number(latest), downloadUrl };
  const problem = limitsProblem(android);
  if (!problem) return { android };
  const settings = [min, latest, downloadUrl].join("\n");
  if (reported !== settings) {
    reported = settings;
    console.error(`[app-builds] ANDROID_* settings ignored, no app version is checked: ${problem}.`);
  }
  return {};
}

/** Whether the app that sent this request is too old. Only Android apps were ever shared, so one that doesn't say is Android. */
export function buildRefused(headers: Headers, builds: AppBuilds = appBuilds()): boolean {
  const limits = headers.get(APP_PLATFORM_HEADER)?.trim().toLowerCase() === "ios" ? builds.ios : builds.android;
  return buildStatus(parseBuild(headers.get(APP_BUILD_HEADER)), limits) === "update-required";
}
