import bcrypt from "bcryptjs";
import Redis from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { withApi } from "@/lib/api/with-api";
import { apiRateLimit } from "@/lib/rate-limit";
import { signAccessToken } from "@/lib/mobile-auth/tokens";
import { blockUser } from "@/lib/services/blocks";
import { votePost } from "@/lib/services/posts";
import { GET as getMe } from "@/app/api/v1/me/route";
import { GET as getFeed } from "@/app/api/v1/feed/route";
import { GET as getPostRoute } from "@/app/api/v1/posts/[id]/route";
import { GET as getCommunity } from "@/app/api/v1/communities/[name]/route";
import { GET as getCommunityPosts } from "@/app/api/v1/communities/[name]/posts/route";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/logout/route";
import type { ApiError, CommunityResponse, MeResponse, MobileLoginResponse, Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { expectOk, join, makeCommunity, makeModerator, makeUser } from "./factories";

/**
 * The HTTP API (#161): the withApi wrapper, cursor pagination and the first
 * read endpoints, called the way Next.js calls route handlers.
 */

const PASSWORD = "api-Password-for-tests-1";

/** A fresh IP per request, so the general per-IP limit only matters where a test wants it. */
const freshIp = () => `10.161.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;

type Call = { token?: string; query?: Record<string, string>; params?: Record<string, string>; ip?: string };

function request(path: string, { token, query, ip }: Call = {}, init: RequestInit = {}) {
  const url = new URL(`http://localhost${path}`);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
  const headers = new Headers(init.headers);
  headers.set("x-forwarded-for", ip ?? freshIp());
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request(url, { ...init, headers });
}

const ctx = (params: Record<string, string> = {}) => ({ params: Promise.resolve(params) });

async function json<T>(response: Response, status: number): Promise<T> {
  const body = response.status === 204 ? null : await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return body as T;
}

async function errorCode(response: Response, status: number) {
  return (await json<ApiError>(response, status)).error.code;
}

/** Signs a user in through the login route and returns the access token. */
async function tokenFor(user: { email: string | null }) {
  const response = await loginRoute(
    request("/api/v1/auth/login", {}, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier: user.email, password: PASSWORD, deviceName: "Test phone", platform: "ios" }),
    })
  );
  return (await json<MobileLoginResponse>(response, 200)).accessToken;
}

const makeAppUser = async (overrides: Parameters<typeof makeUser>[0] = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(PASSWORD, 4) });

/** Visible posts straight in the database, oldest first, a second apart. */
async function makePosts(author: { id: string }, community: { id: string }, count: number, start = Date.now() - 86_400_000) {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const post = await prisma.post.create({
      data: {
        title: `Post ${i}`,
        userId: author.id,
        communityId: community.id,
        status: "PUBLISHED",
        createdAt: new Date(start + i * 1000),
      },
    });
    ids.push(post.id);
  }
  return ids;
}

/** Follows `nextCursor` to the end; returns every batch. */
async function allPages(load: (cursor?: string) => Promise<Response>) {
  const pages: Page<FeedPostData>[] = [];
  let cursor: string | undefined;
  do {
    const page = await json<Page<FeedPostData>>(await load(cursor), 200);
    pages.push(page);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && pages.length < 10);
  return pages;
}

const feedPage = (cursor?: string, call: Call = {}) =>
  getFeed(request("/api/v1/feed", { ...call, query: cursor ? { cursor } : {} }), ctx());

const communityPage = (name: string, query: Record<string, string>, call: Call = {}) =>
  getCommunityPosts(request(`/api/v1/communities/${name}/posts`, { ...call, query }), ctx({ name }));

/* ── withApi ─────────────────────────────────────────────────────────────── */

describe("withApi authentication", () => {
  it("refuses a required route without a token, with WWW-Authenticate", async () => {
    const response = await getMe(request("/api/v1/me"), ctx());
    expect(await errorCode(response, 401)).toBe("UNAUTHORIZED");
    expect(response.headers.get("www-authenticate")).toMatch(/^Bearer/);
  });

  it("serves optional routes to guests", async () => {
    const author = await makeAppUser();
    await makePosts(author, await makeCommunity(author), 2);
    const page = await json<Page<FeedPostData>>(await feedPage(), 200);
    expect(page.items).toHaveLength(2);
    expect(page.items.every((p) => p.myVote === null)).toBe(true);
  });

  it("refuses a bad token on an optional route instead of treating the caller as a guest", async () => {
    expect(await errorCode(await feedPage(undefined, { token: "not-a-token" }), 401)).toBe("UNAUTHORIZED");
    const malformed = request("/api/v1/feed");
    malformed.headers.set("authorization", "Basic abc");
    expect(await errorCode(await getFeed(malformed, ctx()), 401)).toBe("UNAUTHORIZED");
  });

  it("refuses an expired token on an optional route", async () => {
    const user = await makeAppUser();
    await tokenFor(user);
    const session = await prisma.mobileSession.findFirstOrThrow({ where: { userId: user.id } });
    const { token } = await signAccessToken(
      { userId: user.id, sessionId: session.id, sessionVersion: session.sessionVersion },
      new Date(Date.now() - 60 * 60_000)
    );
    expect(await errorCode(await feedPage(undefined, { token }), 401)).toBe("UNAUTHORIZED");
  });

  it("asks for onboarding first, except on routes that allow it", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    await prisma.user.update({ where: { id: user.id }, data: { username: null } });

    expect(await errorCode(await feedPage(undefined, { token }), 403)).toBe("ONBOARDING_REQUIRED");
    const me = await json<MeResponse>(await getMe(request("/api/v1/me", { token }), ctx()), 200);
    expect(me.onboarding).toMatchObject({ needsUsername: true, complete: false });
  });
});

describe("withApi input and errors", () => {
  const echo = withApi(
    {
      auth: "none",
      params: z.object({ id: z.uuid() }),
      query: z.object({ n: z.coerce.number().int().max(5, "n is at most 5.") }),
      body: z.object({ text: z.string().min(1, "Text is required.") }),
    },
    async ({ params, query, body }) => ({ ok: true as const, data: { id: params.id, n: query.n, text: body.text } })
  );
  const post = (body: string, query = "n=1", id: string = crypto.randomUUID()) =>
    echo(
      request(`/api/v1/echo?${query}`, {}, { method: "POST", body, headers: { "content-type": "application/json" } }),
      ctx({ id })
    );

  it("hands validated params, query and body to the handler", async () => {
    const id = crypto.randomUUID();
    expect(await json(await post(JSON.stringify({ text: "hi" }), "n=3", id), 200)).toEqual({ id, n: 3, text: "hi" });
  });

  it("answers 404 for impossible path params", async () => {
    expect(await errorCode(await post(JSON.stringify({ text: "hi" }), "n=1", "nope"), 404)).toBe("NOT_FOUND");
  });

  it("answers 400 with the schema's message for bad query or body", async () => {
    const badQuery = await json<ApiError>(await post(JSON.stringify({ text: "hi" }), "n=9"), 400);
    expect(badQuery.error).toEqual({ code: "INVALID", message: "n is at most 5." });
    const badBody = await json<ApiError>(await post(JSON.stringify({ text: "" })), 400);
    expect(badBody.error.message).toBe("Text is required.");
    expect(await errorCode(await post("not json"), 400)).toBe("INVALID");
  });

  it("logs unexpected errors and answers a plain 500", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = withApi({ auth: "none" }, async () => {
      throw new Error("database password is hunter2");
    });
    const body = await json<ApiError>(await broken(request("/api/v1/broken"), ctx()), 500);
    expect(body.error.code).toBe("INTERNAL");
    expect(JSON.stringify(body)).not.toContain("hunter2");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("keeps the #160 auth routes working through the wrapper", async () => {
    const user = await makeAppUser();
    const login = await loginRoute(
      request("/api/v1/auth/login", {}, {
        method: "POST",
        body: JSON.stringify({ identifier: user.email, password: PASSWORD, deviceName: "Phone", platform: "android" }),
      })
    );
    const { refreshToken } = await json<MobileLoginResponse>(login, 200);
    const logout = await logoutRoute(request("/api/v1/auth/logout", {}, { method: "POST", body: JSON.stringify({ refreshToken }) }));
    await json(logout, 204);
    expect(await prisma.mobileSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
  });
});

/* ── Pagination ──────────────────────────────────────────────────────────── */

describe("cursor pagination", () => {
  it("pages through the home feed in batches of 25 without duplicates or gaps", async () => {
    const author = await makeAppUser();
    const ids = await makePosts(author, await makeCommunity(author), 30);
    const pages = await allPages((cursor) => feedPage(cursor));

    expect(pages.map((p) => p.items.length)).toEqual([25, 5]);
    expect(pages.at(-1)?.nextCursor).toBeNull();
    const seen = pages.flatMap((p) => p.items.map((i) => i.id));
    expect(seen).toEqual([...ids].reverse());
  });

  it("puts pinned posts on top of the first batch only", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    const ids = await makePosts(author, community, 27);
    await prisma.post.update({ where: { id: ids[0] }, data: { isPinned: true } });

    const pages = await allPages((cursor) => communityPage(community.name, cursor ? { cursor } : {}));
    expect(pages[0].items[0].id).toBe(ids[0]);
    expect(pages[0].items).toHaveLength(26);
    const seen = pages.flatMap((p) => p.items.map((i) => i.id));
    expect(seen.filter((id) => id === ids[0])).toHaveLength(1);
    expect(new Set(seen).size).toBe(27);
  });

  it("doesn't repeat or skip posts when new ones arrive while scrolling", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    const ids = await makePosts(author, community, 30);

    const first = await json<Page<FeedPostData>>(await feedPage(), 200);
    await makePosts(author, community, 3, Date.now());
    const second = await json<Page<FeedPostData>>(await feedPage(first.nextCursor!), 200);

    const seen = [...first.items, ...second.items].map((p) => p.id);
    expect(seen).toEqual([...ids].reverse());
  });

  it("orders top and controversial by votes, breaking ties by id", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    const ids = await makePosts(author, community, 28);
    // Three posts stand out; the rest tie at zero.
    await prisma.post.update({ where: { id: ids[5] }, data: { upvotes: 9, downvotes: 1 } });
    await prisma.post.update({ where: { id: ids[9] }, data: { upvotes: 4, downvotes: 7 } });
    await prisma.post.update({ where: { id: ids[2] }, data: { upvotes: 4 } });

    const top = (await allPages((cursor) => communityPage(community.name, { sort: "top", ...(cursor && { cursor }) })))
      .flatMap((p) => p.items.map((i) => i.id));
    const tiedFours = [ids[9], ids[2]].sort().reverse();
    expect(top.slice(0, 3)).toEqual([ids[5], ...tiedFours]);
    expect(new Set(top).size).toBe(28);
    const zeros = top.slice(3);
    expect(zeros).toEqual([...zeros].sort().reverse());

    const controversial = (
      await allPages((cursor) => communityPage(community.name, { sort: "controversial", ...(cursor && { cursor }) }))
    ).flatMap((p) => p.items.map((i) => i.id));
    expect(controversial.slice(0, 2)).toEqual([ids[9], ids[5]]);
    expect(new Set(controversial).size).toBe(28);
  });

  it("refuses malformed cursors and cursors from another list", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    await makePosts(author, community, 26);
    const { nextCursor } = await json<Page<FeedPostData>>(await feedPage(), 200);

    expect(await errorCode(await feedPage("not a cursor!"), 400)).toBe("INVALID");
    expect(await errorCode(await feedPage("bm9wZQ"), 400)).toBe("INVALID");
    expect(await errorCode(await feedPage("x".repeat(300)), 400)).toBe("INVALID");
    // A home-feed cursor can't page a community, nor a "new" cursor a "top" list.
    expect(await errorCode(await communityPage(community.name, { cursor: nextCursor! }), 400)).toBe("INVALID");
    const { nextCursor: newCursor } = await json<Page<FeedPostData>>(await communityPage(community.name, {}), 200);
    expect(await errorCode(await communityPage(community.name, { sort: "top", cursor: newCursor! }), 400)).toBe("INVALID");
  });
});

/* ── Endpoints ───────────────────────────────────────────────────────────── */

describe("GET /api/v1/me", () => {
  it("returns the account with its own email and onboarding state", async () => {
    const user = await makeAppUser();
    const me = await json<MeResponse>(await getMe(request("/api/v1/me", { token: await tokenFor(user) }), ctx()), 200);
    expect(me.user).toMatchObject({ id: user.id, username: user.username, email: user.email, postKarma: 0 });
    expect(me.onboarding.complete).toBe(true);
    expect(me.user).not.toHaveProperty("passwordHash");
  });
});

describe("GET /api/v1/feed", () => {
  it("shows the viewer's votes and hides people they blocked", async () => {
    const viewer = await makeAppUser();
    const troll = await makeAppUser();
    const community = await makeCommunity(viewer);
    const [mine] = await makePosts(viewer, community, 1);
    await makePosts(troll, community, 1);
    expectOk(await votePost(viewer.id, mine, 1));
    expectOk(await blockUser(viewer.id, { userId: troll.id }));

    const page = await json<Page<FeedPostData>>(await feedPage(undefined, { token: await tokenFor(viewer) }), 200);
    expect(page.items.map((p) => [p.id, p.myVote])).toEqual([[mine, 1]]);
    // Guests still see both.
    expect((await json<Page<FeedPostData>>(await feedPage(), 200)).items).toHaveLength(2);
  });
});

describe("GET /api/v1/posts/{id}", () => {
  const getPost = (id: string, call: Call = {}) => getPostRoute(request(`/api/v1/posts/${id}`, call), ctx({ id }));

  it("returns a visible post without anyone's email", async () => {
    const author = await makeAppUser();
    const [id] = await makePosts(author, await makeCommunity(author), 1);
    const response = await getPost(id);
    const text = await response.clone().text();
    const post = await json<FeedPostData>(response, 200);
    expect(post).toMatchObject({ id, authorId: author.id, authorHandle: author.username });
    expect(text).not.toContain(author.email!);
  });

  it("answers 404 for missing, removed or impossible ids", async () => {
    const author = await makeAppUser();
    const [id] = await makePosts(author, await makeCommunity(author), 1);
    await prisma.post.update({ where: { id }, data: { isDeleted: true } });
    expect(await errorCode(await getPost(id), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await getPost(crypto.randomUUID()), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await getPost("not-a-uuid"), 404)).toBe("NOT_FOUND");
  });

  it("answers 403 when the viewer blocked the author, and 404 when the author blocked the viewer", async () => {
    const viewer = await makeAppUser();
    const other = await makeAppUser();
    const community = await makeCommunity(viewer);
    const [theirs] = await makePosts(other, community, 1);
    const token = await tokenFor(viewer);

    expectOk(await blockUser(viewer.id, { userId: other.id }));
    expect(await errorCode(await getPost(theirs, { token }), 403)).toBe("FORBIDDEN");

    await prisma.userBlock.deleteMany({});
    expectOk(await blockUser(other.id, { userId: viewer.id }));
    expect(await errorCode(await getPost(theirs, { token }), 404)).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/communities/{name}", () => {
  const getOne = (name: string, call: Call = {}) => getCommunity(request(`/api/v1/communities/${name}`, call), ctx({ name }));

  it("returns the community, its moderators and events, and an empty role for guests", async () => {
    const owner = await makeAppUser();
    // The owner is the community's first member and moderator.
    const community = await makeCommunity(owner);
    await prisma.event.create({
      data: {
        communityId: community.id,
        creatorId: owner.id,
        title: "Study night",
        startTime: new Date(Date.now() + 3_600_000),
        endTime: new Date(Date.now() + 7_200_000),
      },
    });

    const response = await getOne(community.name);
    const text = await response.clone().text();
    const body = await json<CommunityResponse>(response, 200);
    expect(body.community).toMatchObject({ id: community.id, name: community.name, memberCount: 1 });
    expect(body.moderators).toEqual([{ userId: owner.id, handle: owner.username, image: null }]);
    expect(body.events).toMatchObject([{ title: "Study night", participantCount: 0, isParticipating: false }]);
    expect(body.viewer).toEqual({ isMember: false, canManageSettings: false, canManagePosts: false, hasModerationAccess: false });
    expect(text).not.toContain(owner.email!);
  });

  it("shows a member's and a moderator's role", async () => {
    const owner = await makeAppUser();
    const member = await makeAppUser();
    const mod = await makeAppUser();
    const community = await makeCommunity(owner);
    await join(member, community);
    await makeModerator(mod, community, { canManagePosts: true });

    const asMember = await json<CommunityResponse>(await getOne(community.name, { token: await tokenFor(member) }), 200);
    expect(asMember.viewer).toEqual({ isMember: true, canManageSettings: false, canManagePosts: false, hasModerationAccess: false });
    const asMod = await json<CommunityResponse>(await getOne(community.name, { token: await tokenFor(mod) }), 200);
    expect(asMod.viewer).toEqual({ isMember: true, canManageSettings: false, canManagePosts: true, hasModerationAccess: true });
  });

  it("answers 404 for unknown or impossible names", async () => {
    expect(await errorCode(await getOne("nobody_here"), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await getOne("no spaces!"), 404)).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/communities/{name}/posts", () => {
  it("lists only that community's posts", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    const [ours] = await makePosts(author, community, 1);
    await makePosts(author, await makeCommunity(author), 1);
    const page = await json<Page<FeedPostData>>(await communityPage(community.name, {}), 200);
    expect(page).toEqual({ items: [expect.objectContaining({ id: ours, communityName: community.name })], nextCursor: null });
  });

  it("refuses an unknown sort and answers 404 for an unknown community", async () => {
    const author = await makeAppUser();
    const community = await makeCommunity(author);
    expect(await errorCode(await communityPage(community.name, { sort: "hot" }), 400)).toBe("INVALID");
    expect(await errorCode(await communityPage("nobody_here", {}), 404)).toBe("NOT_FOUND");
  });
});

/* ── General rate limit (Redis) ──────────────────────────────────────────── */

async function redisAvailable() {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  try {
    await redis.connect();
    await redis.ping();
    return true;
  } catch {
    return false;
  } finally {
    redis.disconnect();
  }
}

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

describe.skipIf(!hasRedis)("general API rate limit (Redis)", () => {
  it("allows 300 requests a minute per IP for guests, then answers 429", async () => {
    const ip = freshIp();
    await apiRateLimit.penalty(`ip:${ip}`, 299);
    await json(await feedPage(undefined, { ip }), 200);
    expect(await errorCode(await feedPage(undefined, { ip }), 429)).toBe("RATE_LIMITED");
    // Another IP is unaffected.
    await json(await feedPage(), 200);
  });

  it("counts signed-in requests per user, wherever they come from", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    await apiRateLimit.penalty(`user:${user.id}`, 300);
    expect(await errorCode(await feedPage(undefined, { token }), 429)).toBe("RATE_LIMITED");
  });
});
