import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOME_TOP_DAYS } from "@aresocial/shared/home-feed";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { HOME_FEED_SORTS, type HomeFeedSort } from "@aresocial/shared/validations/api";
import { loadHomeFeedAction } from "@/actions/feed";
import { GET as feedRoute } from "@/app/api/v1/feed/route";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { FEED_PAGE_SIZE, getHomeFeedPage, getUpcomingEventPosts, parseHomeFeedSort } from "@/lib/services/posts";
import { ctx, errorCode, json, request } from "./api-helpers";
import { expectFail, expectOk, makeCommunity, makeUser } from "./factories";

/** Latest, Top and Events on the home page: three feeds from the server (#420). */

const browser = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/auth", () => ({ auth: async () => (browser.userId ? { user: { id: browser.userId } } : null) }));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const at = (ms: number) => new Date(Date.now() + ms);

type Named = { id: string };
let author: Named;
let community: Named;

beforeEach(async () => {
  browser.userId = null;
  author = await makeUser();
  community = await makeCommunity(author);
});

type Draft = { upvotes?: number; downvotes?: number; age?: number; event?: [start: number, end: number]; by?: Named; in?: Named };

/** A visible post written `age` ms ago, announcing an event if `event` says when (ms from now). */
async function add(title: string, { upvotes = 0, downvotes = 0, age = HOUR, event, by = author, in: where = community }: Draft = {}) {
  const post = await prisma.post.create({
    data: { title, userId: by.id, communityId: where.id, status: "PUBLISHED", upvotes, downvotes, createdAt: at(-age) },
  });
  if (event) {
    await prisma.event.create({
      data: { title, communityId: where.id, creatorId: by.id, postId: post.id, startTime: at(event[0]), endTime: at(event[1]) },
    });
  }
  return post;
}

const titles = async (sort: HomeFeedSort, viewerId: string | null = null) =>
  expectOk(await getHomeFeedPage(viewerId, null, sort)).items.map((p) => p.title);

/** Every batch, through the API like the app and through the action like the web. */
async function batches(sort: HomeFeedSort, via: "api" | "web") {
  const out: string[][] = [];
  let cursor: string | null = null;
  do {
    const page: Page<FeedPostData> =
      via === "web" && cursor
        ? expectOk(await loadHomeFeedAction(cursor, sort))
        : await json(await feedRoute(request("/api/v1/feed", { query: { sort, ...(cursor ? { cursor } : {}) } }), ctx()), 200);
    out.push(page.items.map((p) => p.id));
    cursor = page.nextCursor;
  } while (cursor && out.length < 10);
  return out;
}

describe("Top", () => {
  it("has the last days' posts, most upvoted first, whatever their downvotes", async () => {
    await add("Few", { upvotes: 2 });
    await add("Most", { upvotes: 9, downvotes: 8, age: (HOME_TOP_DAYS - 1) * DAY });
    await add("Some", { upvotes: 5 });
    await add("Too old", { upvotes: 500, age: HOME_TOP_DAYS * DAY + HOUR });
    expect(await titles("top")).toEqual(["Most", "Some", "Few"]);
  });
});

describe("Events", () => {
  it("has the events that haven't ended, soonest first, however old the announcement", async () => {
    await add("Just a post");
    await add("Next week", { event: [7 * DAY, 7 * DAY + HOUR] });
    await add("Announced long ago", { age: 90 * DAY, event: [DAY, DAY + HOUR] });
    await add("Going on now", { event: [-HOUR, HOUR] });
    await add("Ended", { event: [-3 * HOUR, -HOUR] });
    for (let i = 0; i < FEED_PAGE_SIZE + 5; i++) await add(`Newer ${i}`, { age: 0 });
    expect(await titles("events")).toEqual(["Going on now", "Announced long ago", "Next week"]);
  });

  it("leaves out closed communities, which stay in Latest", async () => {
    const closed = await makeCommunity(author);
    await add("Open", { event: [DAY, 2 * DAY] });
    await add("Closed", { event: [DAY, 2 * DAY], in: closed });
    await prisma.community.update({ where: { id: closed.id }, data: { status: "CLOSED" } });
    expect(await titles("events")).toEqual(["Open"]);
    expect(await titles("new")).toContain("Closed");
  });

  it("starts with the posts of the \"Upcoming events\" box", async () => {
    for (let i = 0; i < 6; i++) await add(`Event ${i}`, { event: [(6 - i) * DAY, 7 * DAY] });
    const box = await getUpcomingEventPosts(null, 4);
    expect(box.map((p) => p.title)).toEqual((await titles("events")).slice(0, 4));
    expect(box).toHaveLength(4);
  });
});

describe("every home feed", () => {
  it.each(HOME_FEED_SORTS)("%s: pages to the end without repeats, ties included, the same in the app and on the web", async (sort) => {
    // All the same time and votes: only the id tells them apart.
    const start = at(DAY);
    const createdAt = at(-HOUR);
    const count = 2 * FEED_PAGE_SIZE + 5;
    const posts = await prisma.post.createManyAndReturn({
      data: Array.from({ length: count }, (_, i) => ({
        title: `Tie ${i}`,
        userId: author.id,
        communityId: community.id,
        status: "PUBLISHED" as const,
        upvotes: 3,
        createdAt,
      })),
      select: { id: true, title: true },
    });
    await prisma.event.createMany({
      data: posts.map((p) => ({ title: p.title, communityId: community.id, creatorId: author.id, postId: p.id, startTime: start, endTime: at(2 * DAY) })),
    });

    const pages = await batches(sort, "api");
    expect(pages.map((p) => p.length)).toEqual([FEED_PAGE_SIZE, FEED_PAGE_SIZE, 5]);
    expect(new Set(pages.flat()).size).toBe(count);
    expect(await batches(sort, "web")).toEqual(pages);
  });

  it.each(HOME_FEED_SORTS)("%s: hides removed posts, deleted communities and people blocked either way", async (sort) => {
    const [viewer, blocked, blocker] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const gone = await makeCommunity(author);
    const event: Draft["event"] = [DAY, 2 * DAY];
    await add("Visible", { event });
    const removed = await add("Removed", { event });
    await add("In a deleted community", { event, in: gone });
    await add("By someone I blocked", { event, by: blocked });
    await add("By someone who blocked me", { event, by: blocker });
    await prisma.post.update({ where: { id: removed.id }, data: { isDeleted: true } });
    await prisma.community.update({ where: { id: gone.id }, data: { deletedAt: new Date() } });
    expectOk(await blockUser(viewer.id, { userId: blocked.id }));
    expectOk(await blockUser(blocker.id, { userId: viewer.id }));

    expect(await titles(sort, viewer.id)).toEqual(["Visible"]);
  });

  it("refuses a cursor from another tab", async () => {
    for (let i = 0; i <= FEED_PAGE_SIZE; i++) await add(`Event ${i}`, { event: [DAY, 2 * DAY] });
    for (const from of HOME_FEED_SORTS) {
      const { nextCursor } = expectOk(await getHomeFeedPage(null, null, from));
      expect(nextCursor).not.toBeNull();
      for (const to of HOME_FEED_SORTS) {
        const result = await getHomeFeedPage(null, nextCursor, to);
        if (to === from) expectOk(result);
        else expectFail(result, "INVALID");
      }
    }
  });
});

describe("asking for a tab", () => {
  it("is Latest without a sort, for installed apps and pages opened before there were sorts", async () => {
    for (let i = 0; i <= FEED_PAGE_SIZE; i++) await add(`Post ${i}`, { upvotes: i, age: i * HOUR });
    const page = await json<Page<FeedPostData>>(await feedRoute(request("/api/v1/feed"), ctx()), 200);
    expect(page.items[0].title).toBe("Post 0");
    expect(expectOk(await loadHomeFeedAction(page.nextCursor!)).items.map((p) => p.title)).toEqual([`Post ${FEED_PAGE_SIZE}`]);
  });

  it("refuses an unknown sort in the API, and shows Latest for one in the address", async () => {
    expect(await errorCode(await feedRoute(request("/api/v1/feed", { query: { sort: "hot" } }), ctx()), 400)).toBe("INVALID");
    for (const raw of [undefined, "", "hot", "latest", ["top", "new"]]) expect(parseHomeFeedSort(raw)).toBe("new");
    expect(parseHomeFeedSort("events")).toBe("events");
  });
});
