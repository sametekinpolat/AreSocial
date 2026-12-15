/**
 * Which build is running (#249): the version from the root package.json,
 * the build number (commits on main) and the short commit. The Docker build
 * bakes them in as APP_VERSION, APP_BUILD and APP_COMMIT; local runs show
 * "dev".
 */

import { formatBuildLabel } from "@aresocial/shared/format";

type Env = Record<string, string | undefined>;

export type BuildInfo = { version: string; build: string; commit: string };

export function buildInfo(env: Env = process.env): BuildInfo {
  return {
    version: env.APP_VERSION?.trim() || "dev",
    build: env.APP_BUILD?.trim() || "0",
    commit: env.APP_COMMIT?.trim() || "local",
  };
}

/** "0.4.0 (812 · abc1234)", the same format the mobile app shows. */
export function buildLabel(info: BuildInfo = buildInfo()): string {
  return formatBuildLabel(info);
}
