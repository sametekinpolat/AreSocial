import { api } from "@/lib/api";
import { applyBuilds, buildRefused, holdUpdate, updateRequired } from "@/lib/app-update";
import { startLiveStream, type StreamFetch } from "@/lib/live-stream";
import { secureTokens } from "@/lib/secure-tokens";

/** What the app sends, and stops sending once its build is refused (#432). */

const mockRelease = { on: true };
jest.mock("@/lib/config", () => ({
  API_URL: "https://api.test",
  isApiConfigured: true,
  BUILD_NUMBER: 950,
  PLATFORM: "android",
  BUILD_HEADERS: { "x-app-build": "950", "x-app-platform": "android" },
  get IS_RELEASE() {
    return mockRelease.on;
  },
}));

const URL = "https://example.test/app";
const android = (min: number | null, latest = 964) => ({ android: { min, latest, downloadUrl: URL } });
const reply = (status: number, body: unknown = {}) => ({ status, ok: status < 400, json: async () => body }) as Response;
const refusal = () => reply(426, { error: { code: "UPDATE_REQUIRED", message: "Update" } });
const fetch = jest.fn<Promise<Response>, [string, RequestInit]>();
const sent = () => fetch.mock.calls.map(([url]) => url.replace("https://api.test/api/v1", ""));

beforeEach(async () => {
  mockRelease.on = true;
  applyBuilds(undefined);
  fetch.mockReset().mockImplementation(async () => reply(200));
  globalThis.fetch = fetch as never;
  await secureTokens.set({ accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" });
});

it("sends its build with every request and to the live stream", async () => {
  await api.me.get();
  await api.config();
  for (const [, init] of fetch.mock.calls) expect(init.headers).toMatchObject({ "x-app-build": "950", "x-app-platform": "android" });
  expect(api.stream.headers).toEqual({ "x-app-build": "950", "x-app-platform": "android" });
});

it("after a refusal sends only /config and sign-outs, and keeps the session", async () => {
  fetch.mockResolvedValueOnce(refusal());
  await expect(api.me.get()).rejects.toMatchObject({ code: "UPDATE_REQUIRED" });
  expect(updateRequired()).toBe(true);
  fetch.mockClear();

  for (let i = 0; i < 20; i++) await expect(api.me.push.register("ExponentPushToken[x]")).rejects.toMatchObject({ code: "UPDATE_REQUIRED" });
  await expect(api.me.unread()).rejects.toMatchObject({ code: "UPDATE_REQUIRED" });
  expect(sent()).toEqual([]);
  await api.config();
  await api.auth.endSession("r");
  expect(sent()).toEqual(["/config", "/auth/logout"]);
  expect(await secureTokens.get()).toMatchObject({ refreshToken: "r" });
});

it("works again once /config allows the build", async () => {
  applyBuilds(android(960));
  expect(updateRequired()).toBe(true);
  applyBuilds(android(950));
  expect(updateRequired()).toBe(false);
  await api.me.get();
  expect(sent()).toEqual(["/me"]);
});

it("keeps a refusal when /config was only asked for the address", () => {
  buildRefused();
  applyBuilds(android(null), { afterRefusal: true });
  expect(updateRequired()).toBe(true);
  applyBuilds(android(null));
  expect(updateRequired()).toBe(false);
});

it.each([undefined, {}, { ios: android(960).android }, android(970), { android: { min: 960 } } as never])("isn't stopped by a config without usable limits: %j", (builds) => {
  applyBuilds(builds);
  expect(updateRequired()).toBe(false);
});

it("never stops the dev app", async () => {
  mockRelease.on = false;
  applyBuilds(android(960));
  buildRefused();
  expect(updateRequired()).toBe(false);
  await api.me.get();
  expect(sent()).toEqual(["/me"]);
});

it("counts holds, each released once", () => {
  const first = holdUpdate();
  const second = holdUpdate();
  first();
  first();
  // Still held by the second.
  const third = holdUpdate();
  third();
  second();
  second();
  expect(() => holdUpdate()()).not.toThrow();
});

describe("the live stream", () => {
  it("sends the build, and stops for good when it is refused", async () => {
    const stream = jest.fn<ReturnType<StreamFetch>, Parameters<StreamFetch>>(async () => ({ ok: false, status: 426, body: null }));
    const onUpdateRequired = jest.fn();
    const sleep = jest.fn(async () => {});
    startLiveStream({
      fetch: stream,
      url: api.stream.url,
      headers: api.stream.headers,
      token: async () => "a",
      onEvent: jest.fn(),
      onStatus: jest.fn(),
      onUpdateRequired,
      sleep,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0][1].headers).toMatchObject({ "x-app-build": "950", Authorization: "Bearer a" });
    expect(onUpdateRequired).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });
});
