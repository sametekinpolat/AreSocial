import { describe, expect, it, vi } from "vitest";
import { ApiRequestError, cachedTokenStore, createApiClient, SessionChangedError, type FetchLike, type StoredTokens, type TokenStore } from "../src/client";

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

  it("stores nothing when the login asks for a second step (#348)", async () => {
    const store = memoryStore();
    const challenge = { status: "two_factor_required", challenge: "c1", challengeExpiresAt: inMinutes(5), methods: ["totp"] };
    const { fetch } = server({ "POST /auth/login": () => ({ status: 200, body: challenge }) });
    const data = await client(store, fetch).api.auth.login({ identifier: "ada", password: "pw", deviceName: "Pixel", platform: "android" });
    expect(data).toEqual(challenge);
    expect(store.value).toBeNull();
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

  it("asks for the home feed's tab, Latest by default (#420)", async () => {
    const fetch = vi.fn<FetchLike>(async () => reply({ status: 200, body: { items: [], nextCursor: null } }));
    const { api } = client(memoryStore(), fetch);
    await api.feed();
    await api.feed("events", "c1");
    expect(fetch.mock.calls.map(([url]) => url.split("/api/v1")[1])).toEqual(["/feed?sort=new", "/feed?sort=events&cursor=c1"]);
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
    expect(onSignedOut).toHaveBeenCalledWith("UNAUTHORIZED");
  });

  it("passes on why the server ended the session (#303)", async () => {
    const store = memoryStore(tokens(1));
    const why = "You've been signed out because your password was changed. Log in again to continue.";
    const { fetch } = server({
      "POST /auth/refresh": () => ({ status: 401, body: { error: { code: "UNAUTHORIZED", message: why } } }),
      "GET /me": () => error(401, "UNAUTHORIZED"),
    });
    const { api, onSignedOut } = client(store, fetch);
    await expect(api.me.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(onSignedOut).toHaveBeenCalledWith(why);
  });

  it("still says so when the device can't delete the tokens (#375)", async () => {
    const store = memoryStore(tokens(1));
    store.clear = async () => {
      throw new Error("keychain locked");
    };
    const { fetch } = server({ "POST /auth/refresh": () => error(401, "UNAUTHORIZED"), "GET /me": () => error(401, "UNAUTHORIZED") });
    const { api, onSignedOut } = client(store, fetch);
    await expect(api.me.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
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

  it("sends a community search in the address (#421)", async () => {
    const { fetch } = server({ "GET /communities": () => ({ status: 200, body: { communities: [] } }) });
    const { api } = client(memoryStore(), fetch);
    await api.communities.search("müzik & art");
    const url = new URL(vi.mocked(fetch).mock.calls[0]![0]);
    expect([...url.searchParams]).toEqual([["q", "müzik & art"]]);
  });

  it("lists communities as a guest, but needs a token to join or RSVP", async () => {
    const { fetch, calls } = server({ "GET /communities": () => ({ status: 200, body: { communities: [] } }) });
    const { api } = client(memoryStore(), fetch);
    await api.communities.list();
    expect(calls[0].auth).toBeUndefined();
    await expect(api.communities.setMembership("chess", true)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.events.rsvp("e1", true)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.communities.create({ name: "Chess" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.communities.joined()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(calls).toHaveLength(1);
  });

  it("keeps this phone signed in after a password change, with the new access token (#269)", async () => {
    const store = memoryStore(tokens(1));
    const { fetch, calls } = server({
      "PUT /me/password": () => ({
        status: 200,
        body: { message: "Password changed.", accessToken: "access-new", accessTokenExpiresAt: inMinutes(15) },
      }),
      "POST /me/password/add": () => ({ status: 200, body: { message: "Password set." } }),
      "GET /me": () => ({ status: 200, body: { user: { id: "u1" } } }),
    });
    const { api } = client(store, fetch);
    const input = { currentPassword: "old", password: "new-password-1", confirm: "new-password-1" };
    await expect(api.me.settings.changePassword(input)).resolves.toEqual({ message: "Password changed." });
    expect(calls[0]).toMatchObject({ key: "PUT /me/password", auth: "Bearer access-1", body: input });
    expect(store.value).toMatchObject({ accessToken: "access-new", refreshToken: "refresh-1" });
    await api.me.get();
    expect(calls.at(-1)).toMatchObject({ key: "GET /me", auth: "Bearer access-new" });

    await api.me.settings.addPassword({ password: "pw", confirm: "pw" });
    expect(calls.at(-1)).toMatchObject({ key: "POST /me/password/add", body: { password: "pw", confirm: "pw" } });
  });

  it("keeps this phone signed in through a two-factor change (#350)", async () => {
    const store = memoryStore(tokens(1));
    const proof = { password: "pw", code: "123456" };
    const { fetch, calls } = server({
      "POST /me/two-factor/methods/totp/confirm": () => ({
        status: 200,
        body: { message: "On.", recoveryCodes: ["a"], accessToken: "access-new", accessTokenExpiresAt: tokens(1).accessTokenExpiresAt },
      }),
      "DELETE /me/two-factor/methods/email": () => ({ status: 200, body: { message: "Removed." } }),
    });
    const { api } = client(store, fetch);
    await expect(api.me.twoFactor.confirm("totp", "123456")).resolves.toEqual({ message: "On.", recoveryCodes: ["a"] });
    expect(calls[0]).toMatchObject({ auth: "Bearer access-1", body: { code: "123456" } });
    expect(store.value).toMatchObject({ accessToken: "access-new", refreshToken: "refresh-1" });

    // A change that ends no session leaves the tokens alone.
    await api.me.twoFactor.remove("email", proof);
    expect(calls.at(-1)).toMatchObject({ key: "DELETE /me/two-factor/methods/email", auth: "Bearer access-new", body: proof });
    expect(store.value).toMatchObject({ accessToken: "access-new" });
  });

  it("sends this phone's remembered-device token in a header, never in the URL (#350)", async () => {
    const fetch = vi.fn<FetchLike>(async () => ({ ok: true, status: 200, text: async () => "{}", json: async () => ({ items: [] }) }) as never);
    await client(memoryStore(tokens(1)), fetch).api.me.trustedDevices.list("remembered-token");
    const [url, init] = fetch.mock.calls[0];
    expect(url).not.toContain("remembered-token");
    expect(init?.headers).toMatchObject({ "x-trusted-device": "remembered-token" });
  });

  describe("staying signed in on bad connections (#208)", () => {
    it("keeps the tokens when the refresh fails with anything but 401", async () => {
      for (const failure of [error(400, "INVALID"), error(429, "RATE_LIMITED"), error(500, "INTERNAL"), error(503, "UNAVAILABLE")]) {
        const store = memoryStore(tokens(1, 0));
        const { fetch } = server({ "POST /auth/refresh": () => failure });
        const { api, onSignedOut } = client(store, fetch);
        await expect(api.me.get()).rejects.toBeInstanceOf(ApiRequestError);
        expect(store.value?.refreshToken).toBe("refresh-1");
        expect(onSignedOut).not.toHaveBeenCalled();
      }
    });

    it("gives up on a request that hangs, and aborts it", async () => {
      vi.useFakeTimers();
      try {
        let signal: AbortSignal | undefined;
        const fetch: FetchLike = vi.fn((_url, init) => {
          signal = init.signal;
          return new Promise<never>(() => {});
        });
        const store = memoryStore(tokens(1));
        const api = createApiClient({ baseUrl: "https://api.test", tokens: store, fetch, now: () => NOW, timeoutMs: 5_000 });
        const pending = api.feed().catch((e: unknown) => e);
        await vi.advanceTimersByTimeAsync(4_999);
        expect(signal?.aborted).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        expect(await pending).toMatchObject({ code: "NETWORK", status: 0 });
        expect(signal?.aborted).toBe(true);
        expect(store.value?.refreshToken).toBe("refresh-1");
      } finally {
        vi.useRealTimers();
      }
    });

    it("a hanging refresh frees the requests waiting on it", async () => {
      vi.useFakeTimers();
      try {
        const fetch: FetchLike = vi.fn(() => new Promise<never>(() => {}));
        const store = memoryStore(tokens(1, 0));
        const api = createApiClient({ baseUrl: "https://api.test", tokens: store, fetch, now: () => NOW, timeoutMs: 5_000 });
        const waiting = Promise.all([api.feed().catch((e: unknown) => e), api.feed().catch((e: unknown) => e)]);
        await vi.advanceTimersByTimeAsync(5_000);
        expect(await waiting).toEqual([expect.objectContaining({ code: "NETWORK" }), expect.objectContaining({ code: "NETWORK" })]);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(store.value?.refreshToken).toBe("refresh-1");
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe("cachedTokenStore (#208)", () => {
  function counted(initial: StoredTokens | null) {
    const inner = memoryStore(initial);
    const get = vi.fn(inner.get);
    return { inner, get, store: cachedTokenStore({ ...inner, get }) };
  }

  it("reads the persisted copy once", async () => {
    const { get, store } = counted(tokens(1));
    const [a, b] = await Promise.all([store.get(), store.get()]);
    expect(a).toEqual(tokens(1));
    expect(b).toEqual(tokens(1));
    await store.get();
    expect(get).toHaveBeenCalledOnce();
  });

  it("writes through and answers with what was written", async () => {
    const { inner, get, store } = counted(null);
    await store.set(tokens(2));
    expect(inner.value).toEqual(tokens(2));
    expect(await store.get()).toEqual(tokens(2));
    await store.clear();
    expect(inner.value).toBeNull();
    expect(await store.get()).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("keeps new tokens in memory when the phone can't save them, and says so (#373)", async () => {
    const inner = memoryStore(tokens(1));
    const save = vi.fn(inner.set).mockRejectedValueOnce(new Error("keychain locked"));
    const onSaved = vi.fn();
    const store = cachedTokenStore({ ...inner, set: save }, onSaved);
    await store.set(tokens(2));
    expect(await store.get()).toEqual(tokens(2));
    expect(inner.value).toEqual(tokens(1));
    await store.set(tokens(3));
    expect(inner.value).toEqual(tokens(3));
    expect(onSaved.mock.calls).toEqual([[false], [true]]);
  });

  it("doesn't let a slow first read overwrite a newer write", async () => {
    let finishRead!: (t: StoredTokens | null) => void;
    const inner = memoryStore(tokens(1));
    const store = cachedTokenStore({ ...inner, get: () => new Promise((resolve) => (finishRead = resolve)) });
    const first = store.get();
    await store.set(tokens(2));
    finishRead(tokens(1));
    expect(await first).toEqual(tokens(2));
    expect(await store.get()).toEqual(tokens(2));
  });
});

/** Signing out, or handing the phone to someone else, while requests are still running. */
describe("changing accounts with requests still running (#372)", () => {
  const signedIn = (n: number) => ({ status: 200, body: { status: "signed_in", user: {}, onboarding: {}, ...tokens(n) } });
  const who = { identifier: "b", password: "pw", deviceName: "Pixel", platform: "android" as const };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  /** A server whose answers wait until the test releases them, for the paths in `held`. */
  function slowServer(initial: StoredTokens | null, held: string[], routes: Parameters<typeof server>[0]) {
    const inner = memoryStore(initial);
    const store = cachedTokenStore(inner);
    const { fetch, calls } = server(routes);
    const waiting: (() => void)[] = [];
    const slow: FetchLike = async (url, init) => {
      if (held.some((path) => url.includes(path))) await new Promise<void>((resolve) => waiting.push(resolve));
      return fetch(url, init);
    };
    const { api, onSignedOut } = client(store, slow);
    const release = async () => {
      held.length = 0;
      waiting.splice(0).forEach((go) => go());
      await settle();
    };
    return { api, store, inner, calls, onSignedOut, release };
  }

  it("signs out without the network, and hands over the refresh token before clearing", async () => {
    const store = memoryStore(tokens(1));
    const fetch = vi.fn();
    const remember = vi.fn(async () => {
      expect(store.value).toEqual(tokens(1));
    });
    await client(store, fetch).api.auth.signOut(remember);
    expect(remember).toHaveBeenCalledWith("refresh-1");
    expect(store.value).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("signs out even when the tokens can't be read or remembered", async () => {
    const broken = memoryStore(tokens(1));
    broken.get = async () => Promise.reject(new Error("keychain locked"));
    await client(broken, vi.fn()).api.auth.signOut();
    expect(broken.value).toBeNull();

    const store = memoryStore(tokens(1));
    await client(store, vi.fn()).api.auth.signOut(async () => Promise.reject(new Error("disk full")));
    expect(store.value).toBeNull();
  });

  it("ends a server session without touching the stored tokens, and trusts only a 204", async () => {
    const store = memoryStore(tokens(2));
    const answers = [204, 200, 429, 500];
    const { fetch, calls } = server({ "POST /auth/logout": () => ({ status: answers.shift()!, body: {} }) });
    const { api } = client(store, fetch);
    expect(await api.auth.endSession("refresh-1")).toBe(true);
    for (let i = 0; i < 3; i++) expect(await api.auth.endSession("refresh-1")).toBe(false);
    expect(calls[0]).toEqual({ key: "POST /auth/logout", auth: undefined, body: { refreshToken: "refresh-1" } });
    expect(store.value).toEqual(tokens(2));
  });

  it.each([
    ["succeeds", refreshTo(9)],
    ["is refused", () => error(401, "UNAUTHORIZED")],
    ["fails", () => error(500, "INTERNAL")],
  ])("stores nothing and says nothing when a refresh %s after sign-out", async (_name, answer) => {
    const s = slowServer(tokens(1, 0.5), ["/auth/refresh"], { "POST /auth/refresh": answer });
    const late = s.api.me.get().catch((e: unknown) => e);
    await settle();
    await s.api.auth.signOut();
    await s.release();
    expect(await late).toBeInstanceOf(SessionChangedError);
    expect(await late).toMatchObject({ code: "UNAUTHORIZED", message: "" });
    expect(s.inner.value).toBeNull();
    expect(await s.store.get()).toBeNull();
    expect(s.onSignedOut).not.toHaveBeenCalled();
    expect(s.calls.map((c) => c.key)).toEqual(["POST /auth/refresh"]);
  });

  it.each([
    ["succeeds", refreshTo(9)],
    ["is refused", () => error(401, "UNAUTHORIZED")],
    ["fails", () => error(500, "INTERNAL")],
  ])("signs the next account in at once while the last one's refresh hangs, then %s", async (_name, answer) => {
    const s = slowServer(tokens(1, 0.5), ["/auth/refresh"], {
      "POST /auth/refresh": answer,
      "POST /auth/login": () => signedIn(2),
      "GET /me": () => ({ status: 200, body: { user: { id: "b" } } }),
    });
    const late = s.api.me.get().catch((e: unknown) => e);
    await settle();
    await s.api.auth.signOut();
    await s.api.auth.login(who);
    // Doesn't wait for the hanging refresh.
    await expect(s.api.me.get()).resolves.toEqual({ user: { id: "b" } });
    await s.release();
    expect(await late).toBeInstanceOf(SessionChangedError);
    expect(s.inner.value).toEqual(tokens(2));
    expect(await s.store.get()).toEqual(tokens(2));
    expect(s.onSignedOut).not.toHaveBeenCalled();
    expect(s.calls.filter((c) => c.key === "GET /me").map((c) => c.auth)).toEqual(["Bearer access-2"]);
  });

  it("never sends a request again as the next account after a late 401", async () => {
    const s = slowServer(tokens(1), ["/me/profile"], {
      "PATCH /me/profile": () => error(401, "UNAUTHORIZED"),
      "POST /auth/login": () => signedIn(2),
    });
    const late = s.api.me.updateProfile({ name: "A" }).catch((e: unknown) => e);
    await settle();
    await s.api.auth.signOut();
    await s.api.auth.login(who);
    await s.release();
    expect(await late).toBeInstanceOf(SessionChangedError);
    expect(s.calls.filter((c) => c.key === "PATCH /me/profile").map((c) => c.auth)).toEqual(["Bearer access-1"]);
    expect(s.calls.some((c) => c.key === "POST /auth/refresh")).toBe(false);
    expect(s.inner.value).toEqual(tokens(2));
  });

  it("doesn't deliver a late answer to the last account's request", async () => {
    const s = slowServer(tokens(1), ["/me"], { "GET /me": () => ({ status: 200, body: { user: { id: "a" } } }) });
    const late = s.api.me.get().catch((e: unknown) => e);
    await settle();
    await s.api.auth.signOut();
    await s.release();
    expect(await late).toBeInstanceOf(SessionChangedError);
  });

  it("still delivers what a guest was reading when they sign in", async () => {
    const s = slowServer(null, ["/feed"], { "GET /feed": () => ({ status: 200, body: { items: [], nextCursor: null } }), "POST /auth/login": () => signedIn(2) });
    const feed = s.api.feed();
    await settle();
    await s.api.auth.login(who);
    await s.release();
    await expect(feed).resolves.toEqual({ items: [], nextCursor: null });
  });

  it.each([
    ["password", (api: ReturnType<typeof createApiClient>) => api.me.settings.changePassword({ currentPassword: "a", password: "b", confirm: "b" }), "PUT /me/password"],
    ["two-factor", (api: ReturnType<typeof createApiClient>) => api.me.twoFactor.confirm("totp", "123456"), "POST /me/two-factor/methods/totp/confirm"],
  ])("a late %s change stores nothing for the next account", async (_name, change, route) => {
    const s = slowServer(tokens(1), [route.split(" ")[1]], {
      [route]: () => ({ status: 200, body: { message: "ok", accessToken: "access-late", accessTokenExpiresAt: inMinutes(15) } }),
      "POST /auth/login": () => signedIn(2),
    });
    const late = (change(s.api) as Promise<unknown>).catch((e: unknown) => e);
    await settle();
    await s.api.auth.signOut();
    await s.api.auth.login(who);
    await s.release();
    expect(await late).toBeInstanceOf(SessionChangedError);
    expect(s.inner.value).toEqual(tokens(2));
  });

  it("still tells running requests why the server ended the session", async () => {
    const store = memoryStore(tokens(1));
    const { fetch } = server({ "GET /me": () => error(401, "UNAUTHORIZED"), "POST /auth/refresh": () => error(401, "UNAUTHORIZED") });
    const failed = await client(store, fetch).api.me.get().catch((e: unknown) => e);
    expect(failed).not.toBeInstanceOf(SessionChangedError);
    expect((failed as ApiRequestError).message).toContain("You've been signed out");
  });

  it("a sign-out during a slow write leaves memory and storage empty", async () => {
    let finishWrite!: () => void;
    const inner = memoryStore(tokens(1));
    const store = cachedTokenStore({
      ...inner,
      set: async (t) => {
        await new Promise<void>((resolve) => (finishWrite = resolve));
        inner.value = t;
      },
      clear: async () => {
        inner.value = null;
      },
    });
    const writing = store.set(tokens(2));
    await settle();
    const clearing = store.clear();
    expect(await store.get()).toBeNull();
    finishWrite();
    await Promise.all([writing, clearing]);
    expect(await store.get()).toBeNull();
    expect(inner.value).toBeNull();
  });
});
