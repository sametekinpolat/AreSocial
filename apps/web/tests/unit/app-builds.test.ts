import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appBuilds, buildRefused } from "@/lib/app-builds";

/** The ANDROID_* settings for app versions (#432). */

const URL = "https://example.test/app";
const SET = { ANDROID_MIN_BUILD: "900", ANDROID_LATEST_BUILD: "964", ANDROID_DOWNLOAD_URL: URL };
const headers = (build?: string, platform?: string) =>
  new Headers({ ...(build === undefined ? {} : { "X-App-Build": build }), ...(platform ? { "X-App-Platform": platform } : {}) });

let error: ReturnType<typeof vi.spyOn>;
beforeEach(() => void (error = vi.spyOn(console, "error").mockImplementation(() => {})));
afterEach(() => vi.restoreAllMocks());

describe("appBuilds", () => {
  it("checks nothing, silently, when nothing is set", () => {
    expect(appBuilds({})).toEqual({});
    expect(appBuilds({ ANDROID_MIN_BUILD: "", ANDROID_LATEST_BUILD: " ", ANDROID_DOWNLOAD_URL: "" })).toEqual({});
    expect(error).not.toHaveBeenCalled();
  });

  it("reads the settings, with or without a minimum", () => {
    expect(appBuilds(SET)).toEqual({ android: { min: 900, latest: 964, downloadUrl: URL } });
    expect(appBuilds({ ...SET, ANDROID_MIN_BUILD: "" })).toEqual({ android: { min: null, latest: 964, downloadUrl: URL } });
  });

  it.each([
    [{ ANDROID_MIN_BUILD: "965" }, "above the latest"],
    [{ ANDROID_MIN_BUILD: "0.4.1" }, "minimum build isn't"],
    [{ ANDROID_LATEST_BUILD: "" }, "latest build isn't"],
    [{ ANDROID_LATEST_BUILD: "newest" }, "latest build isn't"],
    [{ ANDROID_DOWNLOAD_URL: "" }, "https link"],
    [{ ANDROID_DOWNLOAD_URL: "http://example.test" }, "https link"],
  ])("ignores all of them after a mistake, and logs it once: %j", (wrong, reason) => {
    const env = { ...SET, ...wrong };
    expect(appBuilds(env)).toEqual({});
    expect(appBuilds(env)).toEqual({});
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toContain(reason);
  });
});

describe("buildRefused", () => {
  const builds = appBuilds(SET);
  it.each([
    ["899", "android", true],
    ["900", "android", false],
    ["964", "android", false],
    ["901", undefined, false],
    [undefined, undefined, true],
    [undefined, "android", true],
    ["dev", "android", true],
    ["1", "ios", false],
  ])("build %j on %j: %j", (build, platform, refused) => {
    expect(buildRefused(headers(build, platform), builds)).toBe(refused);
  });

  it("refuses nobody without a minimum or settings", () => {
    expect(buildRefused(headers(), {})).toBe(false);
    expect(buildRefused(headers(), appBuilds({ ...SET, ANDROID_MIN_BUILD: "" }))).toBe(false);
  });
});
