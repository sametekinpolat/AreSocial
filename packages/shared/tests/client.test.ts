import { describe, expect, it, vi } from "vitest";
import { ApiRequestError, createApiClient, type FetchLike, type StoredTokens, type TokenStore } from "../src/client";

/** The API client's token handling (#162), against a fake server. */

const NOW = Date.parse("2026-12-12T12:00:00Z");
const inMinutes = (m: number) => new Date(NOW + m * 60_000).toISOString();

function memoryStore(initial: StoredTokens | null = null): TokenStore & { value: StoredTokens | null } {
  const store = {
    value: initial,
    get: async () => store.value,
    set: async (t: StoredTokens) => {
      store.value = t;
    },
    clear: async () => {
      store.value = null;
    },
  };
  return store;
}

type Reply = { status: number; body?: unknown };
const reply = ({ status, body }: Reply) => ({ status, ok: status < 400, json: async () => body });
const error = (status: number, code: string) => ({ status, body: { error: { code, message: code } } });

/** A fake server: routes by "METHOD /path", records every call. */
function server(routes: Record<string, (init: { headers: Record<string, string>; body?: string }) => Reply>) {
  const calls: { key: string; auth?: string; body?: unknown }[] = [];
  const fetch: FetchLike = vi.fn(async (url, init) => {
    const key = `${init.method} ${url.replace("https://api.test/api/v1", "").split("?")[0]}`;
    calls.push({ key, auth: init.headers.authorization, body: init.body && JSON.parse(init.body) });
    const route = routes[key];
    if (!route) throw new Error(`No route for ${key}`);
    return reply(route(init));
  });
  return { fetch, calls };
}

const tokens = (n: number, expiresInMinutes = 15): StoredTokens => ({
  accessToken: `access-${n}`,
  accessTokenExpiresAt: inMinutes(expiresInMinutes),
  refreshToken: `refresh-${n}`,
});

const refreshTo = (n: number) => () => ({ status: 200, body: { ...tokens(n), onboarding: {} } });

function client(store: TokenStore, fetch: FetchLike, onSignedOut = vi.fn()) {
  return { api: createApiClient({ baseUrl: "https://api.test/", tokens: store, fetch, onSignedOut, now: () => NOW }), onSignedOut };
}

describe("createApiClient", () => {
  it("stores tokens on login and sends the access token", async () => {
    const store = memoryStore();
    const { fetch, calls } = server({
      "POST /auth/login": () => ({ status: 200, body: { status: "signed_in", user: {}, onboarding: {}, ...tokens(1) } }),
      "GET /me": () => ({ status: 200, body: { user: { id: "u1" } } }),
    });
    const { api } = client(store, fetch);
    await api.auth.login({ identifier: "ada", password: "pw", deviceName: "Pixel", platform: "android" });
    expect(store.value?.refreshToken).toBe("refresh-1");
    await api.me.get();
    expect(calls.at(-1)).toMatchObject({ key: "GET /me", auth: "Bearer access-1" });
  });

  it("refreshes shortly before the access token expires", async () => {
    const store = memoryStore(tokens(1, 0.5));
    const { fetch, calls } = server({ "POST /auth/refresh": refreshTo(2), "GET /feed": () => ({ status: 200, body: { items: [], nextCursor: null } }) });
    await client(store, fetch).api.feed();
    expect(calls.map((c) => c.key)).toEqual(["POST /auth/refresh", "GET /feed"]);
    expect(calls[0].body).toEqual({ refreshToken: "refresh-1" });
    expect(calls[1].auth).toBe("Bearer access-2");
    expect(store.value?.refreshToken).toBe("refresh-2");
  });

  it("runs one refresh for many requests at once", async () => {
    const store = memoryStore(tokens(1, 0));
    const { fetch, calls } = server({ "POST /auth/refresh": refreshTo(2), "GET /feed": () => ({ status: 200, body: { items: [], nextCursor: null } }) });
    const { api } = client(store, fetch);
    await Promise.all([api.feed(), api.feed(), api.feed()]);
    expect(calls.filter((c) => c.key === "POST /auth/refresh")).toHaveLength(1);
    expect(calls.filter((c) => c.key === "GET /feed").every((c) => c.auth === "Bearer access-2")).toBe(true);
  });

  it("refreshes and retries once on a 401", async () => {
    const store = memoryStore(tokens(1));
    const { fetch, calls } = server({
      "POST /auth/refresh": refreshTo(2),
      "GET /me": ({ headers }) => (headers.authorization === "Bearer access-2" ? { status: 200, body: { ok: 1 } } : error(401, "UNAUTHORIZED")),
    });
    expect(await client(store, fetch).api.me.get()).toEqual({ ok: 1 });
    expect(calls.map((c) => c.key)).toEqual(["GET /me", "POST /auth/refresh", "GET /me"]);
  });

  it("signs out cleanly when the refresh is refused", async () => {
    const store = memoryStore(tokens(1));
    const { fetch } = server({ "POST /auth/refresh": () => error(401, "UNAUTHORIZED"), "GET /me": () => error(401, "UNAUTHORIZED") });
    const { api, onSignedOut } = client(store, fetch);
    await expect(api.me.get()).rejects.toMatchObject({ code: "UNAUTHORIZED", status: 401 });
    expect(store.value).toBeNull();
    expect(onSignedOut).toHaveBeenCalledOnce();
  });

  it("keeps the session when the network fails", async () => {
    const store = memoryStore(tokens(1, 0));
    const fetch: FetchLike = vi.fn(async () => {
      throw new TypeError("Network request failed");
    });
    const { api, onSignedOut } = client(store, fetch);
    await expect(api.feed()).rejects.toMatchObject({ code: "NETWORK" });
    expect(store.value?.refreshToken).toBe("refresh-1");
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it("turns API errors into ApiRequestError with the server's code and message", async () => {
    const { fetch } = server({ "GET /posts/abc": () => ({ status: 404, body: { error: { code: "NOT_FOUND", message: "Gone." } } }) });
    const failure = await client(memoryStore(), fetch).api.posts.get("abc").catch((e) => e);
    expect(failure).toBeInstanceOf(ApiRequestError);
    expect(failure).toMatchObject({ code: "NOT_FOUND", message: "Gone.", status: 404 });
  });

  it("browses as a guest without tokens, but needs them for required routes", async () => {
    const { fetch, calls } = server({ "GET /communities/cs/posts": () => ({ status: 200, body: { items: [], nextCursor: null } }) });
    const { api } = client(memoryStore(), fetch);
    await api.communities.posts("cs", "top", "abc_123");
    expect(calls[0].auth).toBeUndefined();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.test/api/v1/communities/cs/posts?sort=top&cursor=abc_123");
    await expect(api.me.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("reads profiles as a guest and updates your own with PATCH (#163)", async () => {
    const { fetch, calls } = server({
      "GET /users/ada/comments": () => ({ status: 200, body: { items: [], nextCursor: null } }),
      "PATCH /me/profile": () => ({ status: 200, body: { user: { id: "u1", username: "ada", name: "Ada" } } }),
    });
    const guest = client(memoryStore(), fetch).api;
    await guest.users.comments("ada", "c_1");
    expect(calls[0].auth).toBeUndefined();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.test/api/v1/users/ada/comments?cursor=c_1");
    await expect(guest.me.updateProfile({ name: "Ada" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const { api } = client(memoryStore(tokens(1)), fetch);
    await expect(api.me.updateProfile({ name: "Ada" })).resolves.toEqual({ user: { id: "u1", username: "ada", name: "Ada" } });
    expect(calls.at(-1)).toMatchObject({ body: { name: "Ada" } });
  });

  it("sets a post vote with PUT and the access token", async () => {
    const store = memoryStore(tokens(1));
    const { fetch, calls } = server({
      "PUT /posts/p1/vote": () => ({ status: 200, body: { upvotes: 3, downvotes: 0, myVote: 1 } }),
    });
    const { api } = client(store, fetch);
    await expect(api.posts.vote("p1", 1)).resolves.toEqual({ upvotes: 3, downvotes: 0, myVote: 1 });
    expect(calls[0]).toMatchObject({ key: "PUT /posts/p1/vote", auth: "Bearer access-1", body: { value: 1 } });
    await expect(client(memoryStore(), fetch).api.posts.vote("p1", 0)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("calls the community and event routes (#163) with the right method, path and body", async () => {
    const store = memoryStore(tokens(1));
    const { fetch, calls } = server({
      "GET /communities": () => ({ status: 200, body: { communities: [] } }),
      "POST /communities": () => ({ status: 201, body: { name: "Chess" } }),
      "PUT /communities/c%2Fx/membership": () => ({ status: 200, body: { isMember: true, memberCount: 2 } }),
      "POST /communities/chess/invites": () => ({ status: 201, body: { message: "Invite sent to ada." } }),
      "POST /communities/chess/events": () => ({ status: 201, body: { eventId: "e1", postId: "p1" } }),
      "PUT /events/e1/rsvp": () => ({ status: 200, body: { going: false, participantCount: 0 } }),
    });
    const { api } = client(store, fetch);

    await expect(api.communities.list()).resolves.toEqual({ communities: [] });
    await expect(api.communities.create({ name: "Chess", description: "Blitz" })).resolves.toEqual({ name: "Chess" });
    await expect(api.communities.setMembership("c/x", true)).resolves.toEqual({ isMember: true, memberCount: 2 });
    await api.communities.invite("chess", "ada");
    const times = { startTime: inMinutes(60), endTime: inMinutes(120) };
    await expect(api.communities.createEvent("chess", { title: "Night", ...times })).resolves.toEqual({ eventId: "e1", postId: "p1" });
    await expect(api.events.rsvp("e1", false)).resolves.toEqual({ going: false, participantCount: 0 });

    expect(calls).toEqual([
      { key: "GET /communities", auth: "Bearer access-1", body: undefined },
      { key: "POST /communities", auth: "Bearer access-1", body: { name: "Chess", description: "Blitz" } },
      { key: "PUT /communities/c%2Fx/membership", auth: "Bearer access-1", body: { member: true } },
      { key: "POST /communities/chess/invites", auth: "Bearer access-1", body: { username: "ada" } },
      { key: "POST /communities/chess/events", auth: "Bearer access-1", body: { title: "Night", ...times } },
      { key: "PUT /events/e1/rsvp", auth: "Bearer access-1", body: { going: false } },
    ]);
  });

  it("lists communities as a guest, but needs a token to join or RSVP", async () => {
    const { fetch, calls } = server({ "GET /communities": () => ({ status: 200, body: { communities: [] } }) });
    const { api } = client(memoryStore(), fetch);
    await api.communities.list();
    expect(calls[0].auth).toBeUndefined();
    await expect(api.communities.setMembership("chess", true)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.events.rsvp("e1", true)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.communities.create({ name: "Chess" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(calls).toHaveLength(1);
  });

  it("clears local tokens on logout even if the server can't be reached", async () => {
    const store = memoryStore(tokens(1));
    const fetch: FetchLike = vi.fn(async () => {
      throw new TypeError("offline");
    });
    await expect(client(store, fetch).api.auth.logout()).rejects.toMatchObject({ code: "NETWORK" });
    expect(store.value).toBeNull();
  });
});
