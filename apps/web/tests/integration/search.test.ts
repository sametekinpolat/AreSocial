import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { search, searchSuggestions, type SearchResults } from "@/lib/services/search";
import { parseSearchParams, SEARCH_LIMITS, SEARCH_TYPES } from "@aresocial/shared/validations/search";
import { expectOk, join, makeCommunity, makeUser } from "./factories";

/** A fresh IP per call, so the per-IP rate limit never interferes here. */
let ipSeq = 0;
const ip = () => `10.2.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

type Viewer = { id: string } | null;

async function run(raw: Record<string, string>, viewer: Viewer = null): Promise<SearchResults> {
  return expectOk(await search(parseSearchParams(raw), { viewerId: viewer?.id ?? null, ip: ip() }));
}

/** Titles of the post results, in order. */
async function postTitles(q: string, extra: Record<string, string> = {}, viewer: Viewer = null) {
  const result = await run({ q, ...extra }, viewer);
  if (result.type !== "posts") throw new Error(`expected posts, got ${result.type}`);
  return result.items.map((p) => p.title);
}

async function communityNames(q: string, extra: Record<string, string> = {}, viewer: Viewer = null) {
  const result = await run({ q, type: "communities", ...extra }, viewer);
  if (result.type !== "communities") throw new Error(`expected communities, got ${result.type}`);
  return result.items.map((c) => c.name);
}

async function usernames(q: string, extra: Record<string, string> = {}, viewer: Viewer = null) {
  const result = await run({ q, type: "users", ...extra }, viewer);
  if (result.type !== "users") throw new Error(`expected users, got ${result.type}`);
  return result.items.map((u) => u.username);
}

let seq = 0;

/** A published post, written directly so tests can set any field. */
async function post(
  community: { id: string },
  title: string,
  extra: { body?: string; author?: { id: string }; upvotes?: number; createdAt?: Date; isNsfw?: boolean; status?: "DRAFT" | "PUBLISHED" | "REMOVED"; isDeleted?: boolean } = {}
) {
  const { author, ...fields } = extra;
  const authorId = author?.id ?? (await makeUser()).id;
  return prisma.post.create({
    data: {
      title,
      communityId: community.id,
      userId: authorId,
      status: "PUBLISHED",
      // Distinct times, so "new" has one right order.
      createdAt: new Date(Date.now() - 60_000 * ++seq),
      ...fields,
    },
  });
}

async function community(name: string, description?: string, extra: { isNsfw?: boolean } = {}) {
  const owner = await makeUser();
  const c = await makeCommunity(owner, name);
  return prisma.community.update({ where: { id: c.id }, data: { description, ...extra } });
}

describe("matching", () => {
  it("ignores accents and matches words by their beginning", async () => {
    const c = await community("kulupler");
    await post(c, "Öğrenci kulübü toplantısı");

    for (const q of ["ogrenci", "öğrenci", "OGRENCI", "öğren", "ogren kulub", "kulübü"]) {
      expect(await postTitles(q), q).toEqual(["Öğrenci kulübü toplantısı"]);
    }
    // No stemming: "kulüp" becomes "kulübü" before a vowel, so "kulup" isn't
    // its beginning. Matching such forms is #128.
    expect(await postTitles("kulup")).toEqual([]);
  });

  it("treats the Turkish dotted and dotless i like i", async () => {
    const c = await community("sehir");
    await post(c, "Işık festivali");
    await post(c, "İstanbul gezisi");

    for (const q of ["Işık", "ışık", "isik", "ISIK", "IŞIK"]) expect(await postTitles(q), q).toEqual(["Işık festivali"]);
    for (const q of ["istanbul", "İstanbul", "ISTANBUL", "İSTANBUL", "Istanbul"]) {
      expect(await postTitles(q), q).toEqual(["İstanbul gezisi"]);
    }
  });

  it("works in Cyrillic, Arabic and Farsi script", async () => {
    const c = await community("languages");
    await post(c, "Привет студенты");
    await post(c, "مرحبا بالطلاب");
    await post(c, "دانشجویان ایرانی");

    expect(await postTitles("студенты")).toEqual(["Привет студенты"]);
    expect(await postTitles("студ")).toEqual(["Привет студенты"]);
    expect(await postTitles("مرحبا")).toEqual(["مرحبا بالطلاب"]);
    expect(await postTitles("دانشجویان")).toEqual(["دانشجویان ایرانی"]);
    expect(await postTitles("دانشجو")).toEqual(["دانشجویان ایرانی"]);
  });

  it("needs every word, searches the body too and ranks title matches higher", async () => {
    const c = await community("games");
    await post(c, "Weekly meetup", { body: "We play chess on Fridays" });
    await post(c, "Chess club night", { body: "Everyone welcome" });

    expect(await postTitles("chess")).toEqual(["Chess club night", "Weekly meetup"]);
    expect(await postTitles("chess fridays")).toEqual(["Weekly meetup"]);
    expect(await postTitles("chess tennis")).toEqual([]);
  });

  it("treats search operators and wildcards as plain text", async () => {
    const c = await community("ops");
    await post(c, "Chess club");

    expect(await postTitles("chess & | ! :* ' ( club")).toEqual(["Chess club"]);
    expect(await postTitles("%")).toEqual([]);
    expect(await communityNames("%_")).toEqual([]);
  });

  it("marks the matched words in titles and snippets", async () => {
    const c = await community("highlights");
    await post(c, "Öğrenci kulübü", { body: "Yeni öğrenciler için tanışma etkinliği" });

    const result = await run({ q: "ogrenci" });
    if (result.type !== "posts") throw new Error("expected posts");
    const [hit] = result.items;
    expect(hit.highlight.title).toEqual([
      { text: "Öğrenci", match: true },
      { text: " kulübü", match: false },
    ]);
    expect(hit.highlight.snippet?.some((s) => s.match && s.text === "öğrenciler")).toBe(true);
  });

  it("returns nothing for queries that are too short", async () => {
    const c = await community("short");
    await post(c, "A b c");

    const result = await run({ q: "a" });
    expect(result).toMatchObject({ items: [], total: 0, counts: { posts: 0, communities: 0, users: 0 } });
  });
});

describe("sorting and paging", () => {
  it("sorts posts by relevance, date or score", async () => {
    const c = await community("sorting");
    await post(c, "Chess openings", { upvotes: 5 });
    await post(c, "Chess endgames", { upvotes: 50 });
    await post(c, "Chess puzzles", { upvotes: 1 });

    expect(await postTitles("chess", { sort: "new" })).toEqual(["Chess openings", "Chess endgames", "Chess puzzles"]);
    expect(await postTitles("chess", { sort: "top" })).toEqual(["Chess endgames", "Chess openings", "Chess puzzles"]);
    // Equal relevance: the higher score wins.
    expect(await postTitles("chess", { sort: "relevance" })).toEqual(["Chess endgames", "Chess openings", "Chess puzzles"]);
  });

  it("pages results and counts every type", async () => {
    const c = await community("paging", "All about paging");
    const author = await makeUser({ username: "pagingfan" });
    for (let i = 0; i < SEARCH_LIMITS.pageSize + 5; i++) await post(c, `Paging post ${i}`, { author });

    const first = await run({ q: "paging" });
    expect(first).toMatchObject({ total: SEARCH_LIMITS.pageSize + 5, pageCount: 2, page: 1 });
    expect(first.items).toHaveLength(SEARCH_LIMITS.pageSize);
    expect(first.counts).toEqual({ posts: SEARCH_LIMITS.pageSize + 5, comments: 0, communities: 1, users: 1 });

    const second = await run({ q: "paging", page: "2" });
    expect(second.items).toHaveLength(5);
  });

  it("scopes to one community, posts only", async () => {
    const chess = await community("chess");
    const other = await community("other");
    await post(chess, "Tournament this weekend");
    await post(other, "Tournament results");

    const result = await run({ q: "tournament", community: "chess", type: "users" });
    expect(result.type).toBe("posts");
    expect(result.community).toEqual({ name: "chess" });
    expect(result.items.map((p) => ("title" in p ? p.title : ""))).toEqual(["Tournament this weekend"]);
    expect(result.counts).toEqual({ posts: 1, comments: 0, communities: 0, users: 0 });

    expect((await run({ q: "tournament", community: "missing" })).items).toEqual([]);
  });
});

describe("what must never show up", () => {
  it("leaves out drafts, removed and deleted posts", async () => {
    const c = await community("visibility");
    await post(c, "Visible secret");
    await post(c, "Draft secret", { status: "DRAFT" });
    await post(c, "Removed secret", { status: "REMOVED" });
    await post(c, "Deleted secret", { isDeleted: true });

    expect(await postTitles("secret")).toEqual(["Visible secret"]);
  });

  it("leaves out posts and people with a block either way, but not for others", async () => {
    const c = await community("blocking");
    const viewer = await makeUser({ username: "viewer" });
    const blocked = await makeUser({ username: "blocked_person" });
    const blocker = await makeUser({ username: "blocker_person" });
    await post(c, "Person post one", { author: blocked });
    await post(c, "Person post two", { author: blocker });
    await prisma.userBlock.createMany({
      data: [
        { blockerId: viewer.id, blockedId: blocked.id },
        { blockerId: blocker.id, blockedId: viewer.id },
      ],
    });

    expect(await postTitles("person post", {}, viewer)).toEqual([]);
    expect(await usernames("person", {}, viewer)).toEqual([]);
    expect((await postTitles("person post")).sort()).toEqual(["Person post one", "Person post two"]);
    expect((await usernames("person")).sort()).toEqual(["blocked_person", "blocker_person"]);
  });

  it("hides NSFW posts, posts in NSFW communities and NSFW communities unless asked", async () => {
    const safe = await community("safeplace");
    const nsfw = await community("spicyplace", undefined, { isNsfw: true });
    await post(safe, "Place safe");
    await post(safe, "Place marked", { isNsfw: true });
    await post(nsfw, "Place inside");

    expect(await postTitles("place")).toEqual(["Place safe"]);
    expect(await communityNames("place")).toEqual(["safeplace"]);
    expect((await postTitles("place", { nsfw: "1" })).sort()).toEqual(["Place inside", "Place marked", "Place safe"]);
    expect((await communityNames("place", { nsfw: "1" })).sort()).toEqual(["safeplace", "spicyplace"]);
  });

  it("leaves out profile communities and accounts without a username", async () => {
    const owner = await makeUser({ username: "profileowner" });
    await prisma.community.create({
      data: { name: "u_profileowner", ownerId: owner.id, linkedUserId: owner.id, isUserProfile: true },
    });
    await prisma.user.create({ data: { email: "unfinished@example.test", name: "profileowner twin" } });

    expect(await communityNames("profileowner")).toEqual([]);
    expect(await usernames("profileowner")).toEqual(["profileowner"]);
  });

  it("never matches email addresses", async () => {
    await makeUser({ username: "quietuser", email: "findable.secret@example.test" });
    expect(await usernames("findable")).toEqual([]);
    expect(await usernames("quiet")).toEqual(["quietuser"]);
  });
});

/** A comment, written directly so tests can set any field. */
async function comment(
  onPost: { id: string },
  body: string,
  extra: { author?: { id: string }; upvotes?: number; isDeleted?: boolean; removedByMod?: boolean } = {}
) {
  const { author, ...fields } = extra;
  return prisma.comment.create({
    data: {
      body,
      postId: onPost.id,
      userId: author?.id ?? (await makeUser()).id,
      createdAt: new Date(Date.now() - 60_000 * ++seq),
      ...fields,
    },
  });
}

async function commentBodies(q: string, extra: Record<string, string> = {}, viewer: Viewer = null) {
  const result = await run({ q, type: "comments", ...extra }, viewer);
  if (result.type !== "comments") throw new Error(`expected comments, got ${result.type}`);
  return result.items.map((c) => c.snippet.map((s) => s.text).join(""));
}

describe("comments (#127)", () => {
  it("indexes new and edited comments, ignoring accents, and links into the thread", async () => {
    const c = await community("dersler");
    const p = await post(c, "Final exam help");
    const author = await makeUser({ username: "helper" });
    const made = await comment(p, "Öğretmen slaytları paylaştı", { author });

    expect(await commentBodies("ogretmen slayt")).toEqual(["Öğretmen slaytları paylaştı"]);
    const result = await run({ q: "ogretmen", type: "comments" });
    if (result.type !== "comments") throw new Error("expected comments");
    expect(result.items[0]).toMatchObject({
      id: made.id,
      author: { username: "helper" },
      post: { id: p.id, title: "Final exam help", communityName: "dersler" },
      href: expect.stringMatching(new RegExp(`^/communities/dersler/comments/${p.id}/.+\\?comment=${made.id}$`)),
    });
    expect(result.items[0].snippet.filter((s) => s.match).map((s) => s.text)).toEqual(["Öğretmen"]);

    await prisma.comment.update({ where: { id: made.id }, data: { body: "Notes are on the drive" } });
    expect(await commentBodies("ogretmen")).toEqual([]);
    expect(await commentBodies("drive")).toEqual(["Notes are on the drive"]);
  });

  it("is counted next to the other types, and sorts by relevance, date or score", async () => {
    const c = await community("sorting");
    const p = await post(c, "Unrelated title");
    await comment(p, "chess opening ideas", { upvotes: 1 });
    await comment(p, "chess chess chess", { upvotes: 5 });
    await comment(p, "a chess club", { upvotes: 3 });

    const all = await run({ q: "chess", type: "comments" });
    expect(all.counts).toEqual({ posts: 0, comments: 3, communities: 0, users: 0 });
    // The comment that is all "chess" ranks first.
    expect((await commentBodies("chess", { sort: "relevance" }))[0]).toBe("chess chess chess");
    expect(await commentBodies("chess", { sort: "new" })).toEqual(["chess opening ideas", "chess chess chess", "a chess club"]);
    expect(await commentBodies("chess", { sort: "top" })).toEqual(["chess chess chess", "a chess club", "chess opening ideas"]);
  });

  it("leaves out deleted and removed comments, and comments on posts that aren't visible", async () => {
    const c = await community("hidden");
    const visible = await post(c, "Visible");
    await comment(visible, "secret visible");
    await comment(visible, "secret deleted", { isDeleted: true });
    await comment(visible, "secret removed", { removedByMod: true });
    await comment(await post(c, "Draft", { status: "DRAFT" }), "secret on draft");
    await comment(await post(c, "Removed", { status: "REMOVED" }), "secret on removed");
    await comment(await post(c, "Deleted", { isDeleted: true }), "secret on deleted");
    await comment(await post(c, "Spicy", { isNsfw: true }), "secret on nsfw");

    expect(await commentBodies("secret")).toEqual(["secret visible"]);
    expect(await commentBodies("secret", { nsfw: "1" })).toEqual(expect.arrayContaining(["secret visible", "secret on nsfw"]));
  });

  it("leaves out comments by, and on posts by, people with a block either way", async () => {
    const c = await community("blocks");
    const viewer = await makeUser({ username: "viewer2" });
    const blocked = await makeUser({ username: "blocked2" });
    const blocker = await makeUser({ username: "blocker2" });
    await prisma.userBlock.createMany({
      data: [
        { blockerId: viewer.id, blockedId: blocked.id },
        { blockerId: blocker.id, blockedId: viewer.id },
      ],
    });
    const open = await post(c, "Open thread");
    await comment(open, "lunch plans from a friend");
    await comment(open, "lunch plans from blocked", { author: blocked });
    await comment(open, "lunch plans from blocker", { author: blocker });
    await comment(await post(c, "Their thread", { author: blocked }), "lunch plans on a blocked post");

    expect(await commentBodies("lunch", {}, viewer)).toEqual(["lunch plans from a friend"]);
    expect(await commentBodies("lunch")).toHaveLength(4);
  });
});

describe("communities", () => {
  it("matches names, descriptions and small typos, exact names first", async () => {
    await community("speedchess", "Blitz games");
    await community("chess", "The main chess community");
    await community("photography", "Cameras and lenses");
    await community("hiking", "Weekend trips with cameras");

    expect(await communityNames("chess")).toEqual(["chess", "speedchess"]);
    expect(await communityNames("photgraphy")).toEqual(["photography"]);
    expect((await communityNames("cameras")).sort()).toEqual(["hiking", "photography"]);
  });

  it("sorts by members and by date", async () => {
    const small = await community("runners_small");
    const big = await community("runners_big");
    for (let i = 0; i < 3; i++) await join(await makeUser(), big);
    await join(await makeUser(), small);
    await prisma.community.update({ where: { id: small.id }, data: { createdAt: new Date(Date.now() + 1000) } });

    expect(await communityNames("runners", { sort: "top" })).toEqual(["runners_big", "runners_small"]);
    expect(await communityNames("runners", { sort: "new" })).toEqual(["runners_small", "runners_big"]);
  });

  it("says which ones the viewer has joined", async () => {
    const viewer = await makeUser();
    const c = await community("joinable");
    await join(viewer, c);

    const result = await run({ q: "joinable", type: "communities" }, viewer);
    expect(result.items).toMatchObject([{ name: "joinable", joined: true }]);
  });
});

describe("users", () => {
  it("matches usernames and display names, ignoring accents", async () => {
    await makeUser({ username: "aysegul" });
    const named = await makeUser({ username: "student42" });
    await prisma.user.update({ where: { id: named.id }, data: { name: "Ayşe Yılmaz" } });

    expect((await usernames("ayse")).sort()).toEqual(["aysegul", "student42"]);
    expect(await usernames("yilmaz")).toEqual(["student42"]);
    expect(await usernames("aysegul")).toEqual(["aysegul"]);
  });

  it("sorts by karma", async () => {
    const low = await makeUser({ username: "karma_low" });
    const high = await makeUser({ username: "karma_high" });
    await prisma.user.update({ where: { id: low.id }, data: { postKarma: 1 } });
    await prisma.user.update({ where: { id: high.id }, data: { postKarma: 10, commentKarma: 5 } });

    const result = await run({ q: "karma", type: "users", sort: "top" });
    expect(result.items).toMatchObject([
      { username: "karma_high", karma: 15 },
      { username: "karma_low", karma: 1 },
    ]);
  });
});

describe("searchSuggestions", () => {
  it("returns the best few of each type, scoping only posts", async () => {
    const chess = await community("chess", "Chess players");
    const other = await community("chessfans");
    await makeUser({ username: "chessmaster" });
    for (let i = 0; i < 7; i++) await post(chess, `Chess post ${i}`);
    await post(other, "Chess elsewhere");

    const all = expectOk(await searchSuggestions({ q: "chess", nsfw: false }, { viewerId: null, ip: ip() }));
    expect(all.communities.map((c) => c.name)).toEqual(["chess", "chessfans"]);
    expect(all.users.map((u) => u.username)).toEqual(["chessmaster"]);
    expect(all.posts).toHaveLength(SEARCH_LIMITS.suggest.posts);
    expect(all.posts[0].title.some((s) => s.match)).toBe(true);

    const scoped = expectOk(
      await searchSuggestions({ q: "elsewhere chess", community: "chess", nsfw: false }, { viewerId: null, ip: ip() })
    );
    expect(scoped.posts).toEqual([]);
    expect(scoped.communities).toEqual([]);
  });

  it("returns nothing for short queries", async () => {
    expect(expectOk(await searchSuggestions({ q: "c", nsfw: false }, { viewerId: null, ip: ip() }))).toEqual({
      communities: [],
      users: [],
      posts: [],
    });
  });
});

describe("search operators (#126)", () => {
  it("in: and c: scope to a community, like the community parameter", async () => {
    const chess = await community("chess");
    const other = await community("other");
    await post(chess, "Tournament this weekend");
    await post(other, "Tournament results");

    for (const q of ["in:chess tournament", "c:CHESS tournament", "tournament in:chess"]) {
      const result = await run({ q });
      expect(result.community, q).toEqual({ name: "chess" });
      expect(result.operators, q).toEqual([expect.objectContaining({ kind: "community", value: "chess" })]);
      expect(await postTitles(q), q).toEqual(["Tournament this weekend"]);
    }
  });

  it("by: and u: keep only posts and comments by that person", async () => {
    const c = await community("authors");
    const ada = await makeUser({ username: "ada" });
    const bob = await makeUser({ username: "bob" });
    const p = await post(c, "Robots by Ada", { author: ada });
    await post(c, "Robots by Bob", { author: bob });
    await comment(p, "robots comment by bob", { author: bob });
    await comment(p, "robots comment by ada", { author: ada });

    expect(await postTitles("robots by:ada")).toEqual(["Robots by Ada"]);
    expect(await postTitles("robots u:BOB")).toEqual(["Robots by Bob"]);
    expect(await commentBodies("robots by:ada")).toEqual(["robots comment by ada"]);
    // People and communities aren't "by" anyone.
    expect((await run({ q: "robots by:ada" })).counts).toEqual({ posts: 1, comments: 1, communities: 0, users: 0 });
  });

  it('"phrases" need the words together and in order', async () => {
    const c = await community("phrases");
    await post(c, "Sicilian defence explained");
    await post(c, "Defence of the Sicilian line");
    await post(c, "Sicilian dragon, a defence");

    expect(await postTitles('"sicilian defence"')).toEqual(["Sicilian defence explained"]);
    // Accents ignored inside phrases too.
    await post(c, "Öğrenci kulübü toplantısı");
    expect(await postTitles('"ogrenci kulubu"')).toEqual(["Öğrenci kulübü toplantısı"]);
  });

  it("-word leaves out results with that word", async () => {
    const c = await community("exclusions");
    await post(c, "Chess opening: the gambit");
    await post(c, "Chess opening basics");
    const p = await post(c, "Unrelated");
    await comment(p, "chess gambit comment");
    await comment(p, "chess endgame comment");

    expect(await postTitles("chess -gambit")).toEqual(["Chess opening basics"]);
    expect(await commentBodies("chess -gambit")).toEqual(["chess endgame comment"]);
  });

  it("type: picks the tab", async () => {
    await community("typed", "typed community");
    await makeUser({ username: "typed_user" });
    expect((await run({ q: "typed type:communities" })).type).toBe("communities");
    expect((await run({ q: "typed type:people" })).type).toBe("users");
    expect((await run({ q: "typed type:comments", type: "users" })).type).toBe("comments");
  });

  it("time: keeps only recent posts and comments", async () => {
    const c = await community("recent");
    await post(c, "Fresh news", { createdAt: new Date(Date.now() - 3600_000) });
    await post(c, "Week old news", { createdAt: new Date(Date.now() - 5 * 86_400_000) });
    await post(c, "Ancient news", { createdAt: new Date(Date.now() - 400 * 86_400_000) });

    expect(await postTitles("news time:day")).toEqual(["Fresh news"]);
    expect(await postTitles("news time:week", { sort: "new" })).toEqual(["Fresh news", "Week old news"]);
    expect(await postTitles("news time:year", { sort: "new" })).toEqual(["Fresh news", "Week old news"]);
    expect(await postTitles("news", { sort: "new" })).toHaveLength(3);
  });

  it("works with operators alone", async () => {
    const c = await community("alone");
    const ada = await makeUser({ username: "ada_alone" });
    await post(c, "First by Ada", { author: ada });
    await post(c, "Second by someone else");

    expect(await postTitles("by:ada_alone")).toEqual(["First by Ada"]);
    expect(await postTitles("in:alone", { sort: "new" })).toEqual(["First by Ada", "Second by someone else"]);
    // Only exclusions or a type: nothing to search for.
    expect((await run({ q: "-gambit" })).items).toEqual([]);
    expect((await run({ q: "type:posts" })).items).toEqual([]);
  });

  it("searches an operator naming nothing as plain text, and never errors on unknown ones", async () => {
    const c = await community("plain");
    await post(c, "Notes in missing club");
    await post(c, "Visit site example");

    const missing = await run({ q: "in:missing notes" });
    expect(missing.community).toBeNull();
    expect(missing.operators).toEqual([]);
    expect(await postTitles("in:missing notes")).toEqual(["Notes in missing club"]);
    expect(await postTitles("by:nobody_here notes")).toEqual([]);
    expect(await postTitles("site:example")).toEqual(["Visit site example"]);
    // Tsquery syntax inside phrases and exclusions is just text.
    expect(await postTitles('"notes in & | !missing" -gam&bit|')).toEqual(["Notes in missing club"]);
  });

  it("applies operators to the quick search too", async () => {
    const c = await community("quick");
    const ada = await makeUser({ username: "quick_ada" });
    await post(c, "Quick post by Ada", { author: ada });
    await post(c, "Quick post by Bob");

    const suggestions = expectOk(await searchSuggestions(parseSearchParams({ q: "quick by:quick_ada" }), { viewerId: null, ip: ip() }));
    expect(suggestions.posts.map((p) => p.title.map((s) => s.text).join(""))).toEqual(["Quick post by Ada"]);
    expect(suggestions.communities).toEqual([]);
  });
});

describe("broad searches (#389)", () => {
  const { pageSize, maxPages, rankMax } = SEARCH_LIMITS;
  const max = pageSize * maxPages;

  /** Many posts at once, newest first; `body` and `from` (minutes ago) as given. */
  async function posts(communityId: string, userId: string, count: number, extra: { title?: string; from?: number; isNsfw?: boolean; isDeleted?: boolean } = {}) {
    const { title = "Kampus news", from = 0, ...fields } = extra;
    const now = Date.now();
    await prisma.post.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        title,
        communityId,
        userId,
        status: "PUBLISHED" as const,
        upvotes: (i * 37) % 101,
        createdAt: new Date(now - (from + i + 1) * 60_000),
        ...fields,
      })),
    });
  }

  async function comments(postId: string, userId: string, count: number, body = "kampus talk") {
    const now = Date.now();
    await prisma.comment.createMany({
      data: Array.from({ length: count }, (_, i) => ({ postId, userId, body, createdAt: new Date(now - (i + 1) * 60_000) })),
    });
  }

  it("counts posts exactly up to the last result that can be opened, and says when there are more", async () => {
    const author = await makeUser();
    const c = await community("bigone");
    await posts(c.id, author.id, max - 1);
    expect(await run({ q: "ka" })).toMatchObject({ total: max - 1, pageCount: maxPages, more: { posts: false } });

    await posts(c.id, author.id, 1, { from: max });
    expect(await run({ q: "ka" })).toMatchObject({ total: max, counts: { posts: max }, pageCount: maxPages, more: { posts: false } });

    await posts(c.id, author.id, 1, { from: max + 1 });
    const over = await run({ q: "ka", page: String(maxPages) });
    expect(over).toMatchObject({ total: max, counts: { posts: max }, pageCount: maxPages, page: maxPages });
    expect(over.more).toEqual({ posts: true, comments: false, communities: false, users: false });
    expect(over.items).toHaveLength(pageSize);
  });

  it("does the same for comments, communities and people", async () => {
    const author = await makeUser({ username: "someone" });
    const c = await community("bigone");
    const p = await post(c, "Thread", { author });
    const names = Array.from({ length: max }, (_, i) => `kampus_${i}`);
    await comments(p.id, author.id, max);
    await prisma.community.createMany({ data: names.map((name) => ({ name, ownerId: author.id })) });
    await prisma.user.createMany({ data: names.map((username) => ({ username, email: `${username}@example.test` })) });

    const full = { posts: 0, comments: max, communities: max, users: max };
    expect(await run({ q: "kampus" })).toMatchObject({ counts: full, more: { comments: false, communities: false, users: false } });

    await comments(p.id, author.id, 1);
    await prisma.community.create({ data: { name: "kampus_more", ownerId: author.id } });
    await prisma.user.create({ data: { username: "kampus_more", email: "kampus_more@example.test" } });
    for (const type of ["comments", "communities", "users"] as const) {
      expect(await run({ q: "kampus", type })).toMatchObject({
        type,
        total: max,
        pageCount: maxPages,
        counts: full,
        more: { posts: false, comments: true, communities: true, users: true },
      });
    }
  });

  it("applies block, NSFW and deleted rules before counting and before ranking", async () => {
    const viewer = await makeUser();
    const blocked = await makeUser();
    const author = await makeUser();
    await prisma.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } });
    const c = await community("bigone");
    // More hidden matches than are ranked, all newer than the ones the viewer may see.
    await posts(c.id, blocked.id, rankMax);
    await posts(c.id, author.id, 5, { isNsfw: true });
    await posts(c.id, author.id, 5, { isDeleted: true });
    await posts(c.id, author.id, 3, { title: "Kampus visible", from: rankMax + 10 });
    const p = await post(c, "Thread", { author });
    await comments(p.id, blocked.id, rankMax);
    await comments(p.id, author.id, 2, "kampus visible");

    const seen = await run({ q: "ka" }, viewer);
    expect(seen).toMatchObject({ counts: { posts: 3, comments: 2 }, more: { posts: false, comments: false } });
    expect(await postTitles("ka", {}, viewer)).toEqual(["Kampus visible", "Kampus visible", "Kampus visible"]);
    expect((await run({ q: "ka", type: "comments" }, viewer)).items).toHaveLength(2);
  });

  it("ranks every match up to the limit, and only the newest above it", async () => {
    const author = await makeUser();
    const c = await community("bigone");
    await posts(c.id, author.id, rankMax - 1);
    const best = await post(c, "Kampus kampus kampus", { author, createdAt: new Date(Date.now() - (rankMax + 5) * 60_000) });

    // All ranked by the database at once, as before the limit.
    const all = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Post" p
      ORDER BY ts_rank_cd(p."searchVector", to_tsquery('public.aresocial_search', 'ka:*')) DESC,
        (p.upvotes - p.downvotes) DESC, p."createdAt" DESC, p.id
      LIMIT ${max}`;
    const pages = await Promise.all(Array.from({ length: maxPages }, (_, i) => run({ q: "ka", page: String(i + 1) })));
    expect(pages.flatMap((p) => p.items.map((item) => item.id))).toEqual(all.map((r) => r.id));
    expect(all[0].id).toBe(best.id);

    await posts(c.id, author.id, 1);
    expect((await run({ q: "ka" })).items.map((i) => i.id)).not.toContain(best.id);
    // A second word brings it back, and so does everything that isn't ranked by text.
    expect((await run({ q: '"kampus kampus"' })).items.map((i) => i.id)).toEqual([best.id]);
    await prisma.post.update({ where: { id: best.id }, data: { upvotes: 1000 } });
    expect((await run({ q: "ka", sort: "top" })).items[0].id).toBe(best.id);
    expect((await run({ q: "in:bigone" })).items[0].id).toBe(best.id);
  });

  it("finds two letters only at the start of a word in people's names", async () => {
    const named = await makeUser({ username: "student42" });
    await prisma.user.update({ where: { id: named.id }, data: { name: "Ada Kaya" } });
    const dotted = await makeUser({ username: "student43" });
    await prisma.user.update({ where: { id: dotted.id }, data: { name: "A.Kâmil" } });
    // Close enough for the similarity test alone, but no word starts with "ka".
    const near = await makeUser({ username: "student44" });
    await prisma.user.update({ where: { id: near.id }, data: { name: "Erka K" } });
    for (const username of ["kaan", "ada_ka", "erkan"]) await makeUser({ username });
    await community("erkanfans");

    expect((await usernames("ka")).sort()).toEqual(["ada_ka", "kaan", "student42", "student43"]);
    expect((await run({ q: "ka", type: "users" })).counts.users).toBe(4);
    expect(await usernames("kan")).toContain("erkan");
    // Communities are few, so they still match anywhere.
    expect(await communityNames("ka")).toEqual(["erkanfans"]);

    const quick = expectOk(await searchSuggestions({ q: "ka", nsfw: false }, { viewerId: null, ip: ip() }));
    expect(quick.users.map((u) => u.username)).not.toContain("erkan");
  });

  it("matches one-letter words at the start of a word too", async () => {
    for (const username of ["ali_baran", "ali_can"]) await makeUser({ username });
    expect(await usernames("a b")).toEqual(["ali_baran"]);
  });

  it("fails once when both the results and the counts fail", async () => {
    // An error nobody handles would fail the whole test run.
    const broken = vi.spyOn(prisma, "$queryRaw").mockImplementation((() => Promise.reject(new Error("database is slow"))) as never);
    try {
      for (const type of SEARCH_TYPES) await expect(run({ q: "ka", type })).rejects.toThrow("database is slow");
    } finally {
      broken.mockRestore();
    }
  });
});
