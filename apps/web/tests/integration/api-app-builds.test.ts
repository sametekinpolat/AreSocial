import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MobileRefreshResponse } from "@aresocial/shared/api";
import type { AppConfig } from "@aresocial/shared/university";
import { GET as getConfig } from "@/app/api/v1/config/route";
import { GET as getFeed } from "@/app/api/v1/feed/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import { GET as getStream } from "@/app/api/v1/stream/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/logout/route";
import { POST as refreshRoute } from "@/app/api/v1/auth/refresh/route";
import { collectUserData } from "@/lib/data-export/collect";
import { prisma } from "@/lib/prisma";
import { PASSWORD, ctx, errorCode, json, makeAppUser, postJson, request, signInAs } from "./api-helpers";

/** App versions (#432): builds below the minimum are refused, and each session knows its build. */

const URL = "https://example.test/app";
const set = (min: string, latest = "964") => {
  vi.stubEnv("ANDROID_MIN_BUILD", min);
  vi.stubEnv("ANDROID_LATEST_BUILD", latest);
  vi.stubEnv("ANDROID_DOWNLOAD_URL", URL);
};
/** The same request, from an app that says its build. */
const from = (build: number | string, req: Request) => {
  req.headers.set("X-App-Build", String(build));
  req.headers.set("X-App-Platform", "android");
  return req;
};
const session = (userId: string) => prisma.mobileSession.findFirstOrThrow({ where: { userId } });

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("builds below the minimum", () => {
  it("are refused before anything else, for guests, members, sign-in and the live stream", async () => {
    const user = await makeAppUser();
    const { accessToken: token } = await signInAs(user);
    set("900");
    expect(await errorCode(await getFeed(from(899, request("/api/v1/feed")), ctx()), 426)).toBe("UPDATE_REQUIRED");
    expect(await errorCode(await getMe(from(899, request("/api/v1/me", { token })), ctx()), 426)).toBe("UPDATE_REQUIRED");
    // Never a 401, which would make the app sign out.
    expect(await errorCode(await getMe(from(899, request("/api/v1/me", { token: "bad" })), ctx()), 426)).toBe("UPDATE_REQUIRED");
    expect(await errorCode(await getStream(from(899, request("/api/v1/stream", { token })), ctx()), 426)).toBe("UPDATE_REQUIRED");
    const login = { identifier: user.email, password: PASSWORD, deviceName: "Phone", platform: "android" };
    expect(await errorCode(await loginRoute(from(899, postJson("/api/v1/auth/login", login))), 426)).toBe("UPDATE_REQUIRED");
  });

  it("count as the oldest when they don't say which one they are", async () => {
    set("900");
    expect(await errorCode(await getFeed(request("/api/v1/feed"), ctx()), 426)).toBe("UPDATE_REQUIRED");
    expect(await errorCode(await getFeed(from("abc", request("/api/v1/feed")), ctx()), 426)).toBe("UPDATE_REQUIRED");
  });

  it("keep their session through a refused refresh, and can still sign out and read the config", async () => {
    const user = await makeAppUser();
    const { refreshToken } = await signInAs(user);
    set("900");
    expect(await errorCode(await refreshRoute(from(899, postJson("/api/v1/auth/refresh", { refreshToken }))), 426)).toBe("UPDATE_REQUIRED");
    expect((await session(user.id)).revokedAt).toBeNull();
    // After the update the same token works.
    const next = await json<MobileRefreshResponse>(await refreshRoute(from(964, postJson("/api/v1/auth/refresh", { refreshToken }))), 200);

    const config = await json<AppConfig>(await getConfig(from(1, request("/api/v1/config"))), 200);
    expect(config.builds).toEqual({ android: { min: 900, latest: 964, downloadUrl: URL } });
    expect(config.uploads).toBeDefined();
    await json(await logoutRoute(from(1, postJson("/api/v1/auth/logout", { refreshToken: next.refreshToken }))), 204);
    expect((await session(user.id)).revokedReason).toBe("LOGOUT");
  });
});

describe("everyone else", () => {
  it("gets in at and above the minimum", async () => {
    set("900");
    for (const build of [900, 964, 2000]) await json(await getFeed(from(build, request("/api/v1/feed")), ctx()), 200);
  });

  it.each([
    ["no settings", "", ""],
    ["no minimum", "", "964"],
    ["a minimum above the latest", "965", "964"],
    ["a minimum that isn't a number", "0.4.1", "964"],
  ])("gets in with %s", async (_what, min, latest) => {
    if (min || latest) set(min, latest);
    await json(await getFeed(request("/api/v1/feed"), ctx()), 200);
    await json(await getFeed(from(1, request("/api/v1/feed")), ctx()), 200);
  });

  it("reads a config without limits when there are none", async () => {
    expect((await json<AppConfig>(await getConfig(request("/api/v1/config")), 200)).builds).toEqual({});
  });
});

describe("the build of a session", () => {
  it("is saved at sign-in and refresh, kept when a request doesn't say it, and exported", async () => {
    const user = await makeAppUser();
    const login = { identifier: user.email, password: PASSWORD, deviceName: "Phone", platform: "android" };
    let { refreshToken } = await json<MobileRefreshResponse>(await loginRoute(from(950, postJson("/api/v1/auth/login", login))), 200);
    expect((await session(user.id)).appBuild).toBe(950);

    ({ refreshToken } = await json<MobileRefreshResponse>(await refreshRoute(from(964, postJson("/api/v1/auth/refresh", { refreshToken }))), 200));
    expect((await session(user.id)).appBuild).toBe(964);
    await json(await refreshRoute(postJson("/api/v1/auth/refresh", { refreshToken })), 200);
    expect((await session(user.id)).appBuild).toBe(964);

    const sessions = (await collectUserData(user.id))!.files["sessions.json"] as Record<string, unknown>[];
    expect(sessions).toEqual([expect.objectContaining({ kind: "app", device: "Phone", appBuild: 964 })]);
  });

  it("is empty for apps from before they sent it", async () => {
    const user = await makeAppUser();
    await signInAs(user);
    expect((await session(user.id)).appBuild).toBeNull();
  });
});
