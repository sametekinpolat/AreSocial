import { describe, expect, it } from "vitest";
import { buildStatus, limitsProblem, parseBuild, type BuildLimits } from "../src/app-builds";

/** Which app builds still work (#432). */

const limits: BuildLimits = { min: 900, latest: 964, downloadUrl: "https://example.test/app" };

describe("parseBuild", () => {
  it.each([["964", 964], [" 964 ", 964], ["1", 1], ["2100000000", 2_100_000_000]])("reads %j", (text, build) => {
    expect(parseBuild(text)).toBe(build);
  });
  it.each([null, undefined, "", "0", "-5", "9.5", "1e3", "dev", "964x", "2100000001", "99999999999"])("refuses %j", (text) => {
    expect(parseBuild(text)).toBeNull();
  });
});

describe("buildStatus", () => {
  it.each([
    [899, "update-required"],
    [900, "update-available"],
    [963, "update-available"],
    [964, "ok"],
    [1000, "ok"],
    [null, "update-required"],
  ])("build %j is %s", (build, status) => {
    expect(buildStatus(build, limits)).toBe(status);
  });

  it("refuses nobody without a minimum", () => {
    expect(buildStatus(null, { ...limits, min: null })).toBe("update-available");
    expect(buildStatus(1, { ...limits, min: undefined } as never)).toBe("update-available");
  });

  it.each([undefined, null])("checks nothing without limits: %j", (none) => {
    expect(buildStatus(1, none)).toBe("ok");
    expect(buildStatus(null, none)).toBe("ok");
  });

  it.each([
    { ...limits, min: 965 },
    { ...limits, min: NaN },
    { ...limits, min: "900" },
    { ...limits, latest: NaN },
    { ...limits, latest: 9.5 },
    { ...limits, downloadUrl: "" },
    { ...limits, downloadUrl: "http://example.test/app" },
    { ...limits, downloadUrl: "javascript:alert(1)" },
    { min: 900 },
  ])("never locks anyone out over limits that make no sense: %j", (wrong) => {
    expect(limitsProblem(wrong as BuildLimits)).not.toBeNull();
    expect(buildStatus(1, wrong as BuildLimits)).toBe("ok");
  });
});
