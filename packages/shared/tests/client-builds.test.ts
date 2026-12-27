import { expect, it, vi } from "vitest";
import { createApiClient, type FetchLike, type StoredTokens } from "../src/client";

/** The app's build goes with every request, and a refused build keeps its session (#432). */

const HEADERS = { "x-app-build": "964", "x-app-platform": "android" };
const TOKENS: StoredTokens = { accessToken: "a", accessTokenExpiresAt: "2099-01-01T00:00:00.000Z", refreshToken: "r" };

function setup(tokens: StoredTokens | null, reply: { status: number; body?: unknown }) {
  const store = { value: tokens, get: async () => store.value, set: async (t: StoredTokens) => void (store.value = t), clear: async () => void (store.value = null) };
  const fetch = vi.fn<FetchLike>(async () => ({ status: reply.status, ok: reply.status < 400, json: async () => reply.body }));
  const onSignedOut = vi.fn();
  const onUpdateRequired = vi.fn();
  const api = createApiClient({ baseUrl: "https://api.test", tokens: store, fetch, headers: HEADERS, onSignedOut, onUpdateRequired });
  return { api, store, fetch, onSignedOut, onUpdateRequired };
}
const refusal = { status: 426, body: { error: { code: "UPDATE_REQUIRED", message: "Update" } } };

it("sends the build signed in, signed out, and with a sign-out", async () => {
  const { api, fetch } = setup(TOKENS, { status: 200, body: {} });
  await api.me.get();
  await api.config();
  await api.auth.endSession("r");
  expect(fetch).toHaveBeenCalledTimes(3);
  for (const [, init] of fetch.mock.calls) expect(init.headers).toMatchObject(HEADERS);
  expect(fetch.mock.calls[0][1].headers.authorization).toBe("Bearer a");
});

it("gives the live stream the same headers", () => {
  expect(setup(TOKENS, refusal).api.stream.headers).toEqual(HEADERS);
});

it.each([
  ["a request", TOKENS],
  ["a refresh", { ...TOKENS, accessTokenExpiresAt: "2020-01-01T00:00:00.000Z" }],
])("reports a refusal of %s and keeps the tokens", async (_what, tokens) => {
  const { api, store, onSignedOut, onUpdateRequired } = setup(tokens, refusal);
  await expect(api.me.get()).rejects.toMatchObject({ code: "UPDATE_REQUIRED", status: 426 });
  expect(onUpdateRequired).toHaveBeenCalledTimes(1);
  expect(store.value).toEqual(tokens);
  expect(onSignedOut).not.toHaveBeenCalled();
});

it("reports nothing for other errors", async () => {
  const { api, onUpdateRequired } = setup(TOKENS, { status: 403, body: { error: { code: "FORBIDDEN", message: "No" } } });
  await expect(api.me.get()).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(onUpdateRequired).not.toHaveBeenCalled();
});
