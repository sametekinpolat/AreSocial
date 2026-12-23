import { describe, expect, it, vi } from "vitest";
import { createApiClient, type FetchLike, type StoredTokens, type TokenStore } from "../src/client";

/** Direct messages in the API client (#341): paths, methods and bodies. */

const NOW = Date.parse("2026-12-21T12:00:00Z");
const tokens = (n: number, minutes = 15): StoredTokens => ({
  accessToken: `access-${n}`,
  accessTokenExpiresAt: new Date(NOW + minutes * 60_000).toISOString(),
  refreshToken: `refresh-${n}`,
});
function store(initial: StoredTokens | null): TokenStore & { value: StoredTokens | null } {
  const s = {
    value: initial,
    get: async () => s.value,
    set: async (t: StoredTokens) => void (s.value = t),
    clear: async () => void (s.value = null),
  };
  return s;
}

function setup(initial: StoredTokens | null = tokens(1)) {
  const calls: { method: string; url: string; auth?: string; body?: unknown }[] = [];
  const fetch: FetchLike = vi.fn(async (url, init) => {
    calls.push({ method: init.method, url, auth: init.headers.authorization, body: init.body && JSON.parse(init.body) });
    if (url.endsWith("/auth/refresh")) return { status: 200, ok: true, json: async () => ({ ...tokens(2), onboarding: {} }) };
    const empty = init.method === "PUT" && new URL(url).pathname.endsWith("/read");
    const status = empty || init.method === "DELETE" ? 204 : 200;
    return { status, ok: true, json: async () => ({}) };
  });
  const api = createApiClient({ baseUrl: "https://api.test/", tokens: store(initial), fetch, now: () => NOW });
  return { api, calls };
}

describe("direct messages client (#341)", () => {
  it("calls each route with its method and body", async () => {
    const { api, calls } = setup();
    await api.conversations.list("c-1");
    await api.conversations.get("abc", "m-1");
    await api.conversations.reply("abc", "Hi");
    await expect(api.conversations.read("abc")).resolves.toBeUndefined();
    await expect(api.conversations.read("abc", "m-5")).resolves.toBeUndefined();
    await api.messages.send("u-2", "Hello");
    await expect(api.messages.delete("m-9")).resolves.toBeUndefined();
    await api.messages.canMessage("u-2");
    await api.me.messaging.get();
    await api.me.messaging.set("MESSAGED_ONLY");
    await api.me.unread();

    const base = "https://api.test/api/v1";
    expect(calls.map((c) => `${c.method} ${c.url.replace(base, "")}`)).toEqual([
      "GET /conversations?cursor=c-1",
      "GET /conversations/abc?cursor=m-1",
      "POST /conversations/abc/messages",
      "PUT /conversations/abc/read",
      "PUT /conversations/abc/read?upTo=m-5",
      "POST /messages",
      "DELETE /messages/m-9",
      "GET /messages/can-message/u-2",
      "GET /me/messaging",
      "PUT /me/messaging",
      "GET /me/unread",
    ]);
    expect(calls[2]!.body).toEqual({ body: "Hi" });
    expect(calls[5]!.body).toEqual({ to: "u-2", body: "Hello" });
    expect(calls[9]!.body).toEqual({ whoCanMessage: "MESSAGED_ONLY" });
    expect(calls.every((c) => c.auth === "Bearer access-1")).toBe(true);
  });

  it("gives the stream its address and a fresh token", async () => {
    const { api, calls } = setup(tokens(1, 0.5));
    expect(api.stream.url).toBe("https://api.test/api/v1/stream");
    await expect(api.stream.accessToken()).resolves.toBe("access-2");
    expect(calls.map((c) => c.url)).toEqual(["https://api.test/api/v1/auth/refresh"]);
  });

  it("has no stream token when signed out", async () => {
    await expect(setup(null).api.stream.accessToken()).resolves.toBeNull();
  });
});
