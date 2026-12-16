import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET as searchRoute } from "@/app/api/v1/search/route";
import { GET as suggestRoute } from "@/app/api/v1/search/suggestions/route";
import { search } from "@/lib/services/search";
import type { SearchResponse, SearchSuggestionsResponse } from "@aresocial/shared/api";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { expectOk, join, makeComment, makeCommunity, makePost } from "./factories";
import { ctx, json, makeAppUser, request, tokenFor } from "./api-helpers";

/**
 * Search in the app (#268): `/api/v1/search` and `/search/suggestions` are
 * the web's search service, so results, order and visibility match the web.
 */

/** A word no other test uses, so results are only this test's rows. */
const word = () => `zq${Math.random().toString(36).slice(2, 8)}`;

const find = (query: Record<string, string>, token?: string) => searchRoute(request("/api/v1/search", { token, query }), ctx());
const suggest = (query: Record<string, string>, token?: string) =>
  suggestRoute(request("/api/v1/search/suggestions", { token, query }), ctx());

async function setup() {
  const w = word();
  const owner = await makeAppUser();
  const author = await makeAppUser();
  const viewer = await makeAppUser();
  const community = await makeCommunity(owner, `${w}_club`.slice(0, 21));
  await join(author, community);
  const first = await makePost(author, community, `${w} study notes`);
  const second = await makePost(owner, community, `More ${w} tips`);
  await makeComment(author, first, `I like ${w} a lot`);
  return { w, owner, author, viewer, community, first, second };
}

describe("GET /api/v1/search", () => {
  it("returns the same posts, order and counts as the web's search page", async () => {
    const { w, viewer, first, second } = await setup();
    const token = await tokenFor(viewer);
    const data = await json<SearchResponse>(await find({ q: w, sort: "new" }, token), 200);
    const web = expectOk(await search(parseSearchParams({ q: w, sort: "new" }), { viewerId: viewer.id, ip: "10.9.9.9" }));

    expect(data.type).toBe("posts");
    expect(data.items.map((p) => p.id)).toEqual(web.items.map((p) => p.id));
    expect(data.items.map((p) => p.id).sort()).toEqual([first.id, second.id].sort());
    expect(data.counts).toEqual(web.counts);
    expect(data.counts).toMatchObject({ posts: 2, comments: 1, communities: 1 });
  });

  it("searches comments, communities and people, and works for guests", async () => {
    const { w, community, author } = await setup();
    const comments = await json<SearchResponse>(await find({ q: w, type: "comments" }), 200);
    expect(comments.type).toBe("comments");
    expect(comments.items).toHaveLength(1);

    const communities = await json<SearchResponse>(await find({ q: w, type: "communities" }), 200);
    expect(communities.type === "communities" && communities.items.map((c) => c.name)).toEqual([community.name]);

    const people = await json<SearchResponse>(await find({ q: author.username!, type: "users" }), 200);
    expect(people.type === "users" && people.items.map((u) => u.username)).toContain(author.username);
  });

  it("hides posts by people you blocked, as on the web", async () => {
    const { w, viewer, author, second } = await setup();
    await prisma.userBlock.create({ data: { blockerId: viewer.id, blockedId: author.id } });
    const data = await json<SearchResponse>(await find({ q: w }, await tokenFor(viewer)), 200);
    expect(data.items.map((p) => p.id)).toEqual([second.id]);
  });

  it("falls back to defaults for bad values and gives nothing for a too-short query", async () => {
    const { w } = await setup();
    const data = await json<SearchResponse>(await find({ q: w, type: "nope", sort: "worst", page: "99" }), 200);
    expect(data).toMatchObject({ type: "posts", sort: "relevance", page: 1 });
    const short = await json<SearchResponse>(await find({ q: "z" }), 200);
    expect(short.items).toEqual([]);
  });
});

describe("GET /api/v1/search/suggestions", () => {
  it("suggests communities and posts while typing", async () => {
    const { w, community } = await setup();
    const data = await json<SearchSuggestionsResponse>(await suggest({ q: w }), 200);
    expect(data.communities.map((c) => c.name)).toEqual([community.name]);
    expect(data.posts).toHaveLength(2);
    expect(data.posts[0]!.title.some((s) => s.match)).toBe(true);
  });

  it("answers an empty list for a too-short query", async () => {
    expect(await json<SearchSuggestionsResponse>(await suggest({ q: "z" }), 200)).toEqual({ communities: [], users: [], posts: [] });
  });
});
