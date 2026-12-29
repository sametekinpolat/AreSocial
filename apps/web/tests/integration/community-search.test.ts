import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createCommunityAction } from "@/actions/communities";
import { GET as listRoute } from "@/app/api/v1/communities/route";
import { DIRECTORY_PAGE_SIZE } from "@/lib/services/communities";
import { searchCommunities } from "@/lib/services/community-search";
import type { CommunitySearchResponse } from "@aresocial/shared/api";
import { expectFail, expectOk, join, makeCommunity, makeUser } from "./factories";
import { ctx, freshIp, json, limitTestIp, makeAppUser, request, tokenFor } from "./api-helpers";

/** The directory's search (#421): every community, and whether a name is free. */

const browser: { userId: string | null } = { userId: null };
vi.mock("@/auth", () => ({ auth: async () => (browser.userId ? { user: { id: browser.userId } } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const find = async (q: string, viewer: { id: string } | null = null) =>
  expectOk(await searchCommunities(q, { viewerId: viewer?.id ?? null, ip: freshIp() }));
const names = async (q: string) => (await find(q)).communities.map((c) => c.name);

async function community(name: string, data: { description?: string; isNsfw?: boolean; status?: "CLOSED"; deletedAt?: Date } = {}) {
  const made = await makeCommunity(await makeUser(), name);
  return prisma.community.update({ where: { id: made.id }, data });
}

describe("searchCommunities", () => {
  it("finds a community that isn't on the directory's first page", async () => {
    const owner = await makeUser();
    await makeCommunity(owner, "Board_Games");
    await prisma.community.updateMany({ data: { createdAt: new Date("2026-01-01") } });
    await prisma.community.createMany({
      data: Array.from({ length: DIRECTORY_PAGE_SIZE }, (_, i) => ({ name: `filler_${i}`, ownerId: owner.id, memberCount: 5 })),
    });
    expect(await names("board games")).toEqual(["Board_Games"]);
  });

  it("matches spaces, accents, case, a small typo and descriptions", async () => {
    await community("Board_Games");
    await community("Muzik");
    await community("Photography");
    await community("Chess", { description: "Haftalık satranç geceleri" });
    expect(await names("board games")).toEqual(["Board_Games"]);
    expect(await names("BOARD_games")).toEqual(["Board_Games"]);
    expect(await names("photgraphy")).toEqual(["Photography"]);
    expect(await names("müzik")).toEqual(["Muzik"]);
    expect(await names("SATRANC")).toEqual(["Chess"]);
  });

  it("puts the best match first, not the biggest community", async () => {
    await community("Chess_Openings");
    await community("Chess");
    await prisma.community.updateMany({ where: { name: "Chess_Openings" }, data: { memberCount: 900 } });
    expect(await names("chess")).toEqual(["Chess", "Chess_Openings"]);
  });

  it("reads operators as plain words", async () => {
    await community("Chess");
    await community("Type_Design");
    expect(await names("type:design")).toEqual(["Type_Design"]);
    expect(await names("in:chess")).toEqual([]);
    expect(await names("%_")).toEqual([]);
  });

  it("returns directory rows with the viewer's own state, and nothing of it to guests", async () => {
    const [owner, member] = [await makeUser(), await makeUser()];
    const chess = await makeCommunity(owner, "Chess");
    await join(member, chess);
    await prisma.community.update({ where: { id: chess.id }, data: { status: "CLOSED" } });

    const row = async (viewer: { id: string } | null) => (await find("chess", viewer)).communities[0];
    expect(await row(member)).toMatchObject({ isMember: true, isOwner: false, isClosed: true, memberCount: 2 });
    expect(await row(owner)).toMatchObject({ isOwner: true });
    expect(await row(null)).toMatchObject({ isMember: false, isOwner: false, isClosed: true });
    expect(await row(null)).not.toHaveProperty("ownerId");
  });

  it("lists communities marked NSFW, as the directory does", async () => {
    await community("Anatomy", { isNsfw: true });
    expect(await names("anatomy")).toEqual(["Anatomy"]);
  });

  it("stops at one page and says there are more", async () => {
    const owner = await makeUser();
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `club_${n}_${i}`, ownerId: owner.id }));
    await prisma.community.createMany({ data: rows(DIRECTORY_PAGE_SIZE) });
    expect(await find("club")).toMatchObject({ more: false });
    await prisma.community.createMany({ data: rows(1) });
    const { communities, more } = await find("club");
    expect([communities.length, more]).toEqual([DIRECTORY_PAGE_SIZE, true]);
  });

  it("finds nothing for a query that is too short", async () => {
    await community("Chess");
    expect(await find(" c ")).toEqual({ communities: [], more: false, nameCheck: null });
  });

  it("limits how often someone can search", async () => {
    const ip = limitTestIp();
    let last;
    for (let i = 0; i < 121; i++) last = await searchCommunities("x!", { viewerId: null, ip });
    expectFail(last!, "RATE_LIMITED");
  });
});

describe("the name to offer", () => {
  it("is free when no community has it", async () => {
    expect((await find("Fotoğraf Kulübü")).nameCheck).toEqual({ name: "Fotograf_Kulubu", taken: false });
  });

  it("is taken in any case, and that community is always in the results", async () => {
    await community("Board_Games");
    expect((await find("BOARD GAMES")).nameCheck).toEqual({ name: "BOARD_GAMES", taken: true });

    // The name is cut, so the community that has it doesn't contain every word.
    await community("International_chess_f");
    const long = await find("International chess federation");
    expect(long.nameCheck).toEqual({ name: "International_chess_f", taken: true });
    expect(long.communities.map((c) => c.name)).toEqual(["International_chess_f"]);
  });

  it("is taken by a deleted community, which itself stays hidden (#399)", async () => {
    await community("Gone_Club", { deletedAt: new Date() });
    expect(await find("gone club")).toEqual({ communities: [], more: false, nameCheck: { name: "gone_club", taken: true } });
  });

  it("is left out when the text makes no valid name", async () => {
    expect((await find("ab")).nameCheck).toBeNull();
    expect((await find("日本語")).nameCheck).toBeNull();
  });
});

describe("GET /api/v1/communities?q=", () => {
  it("searches with the viewer's membership; without q it is still the directory", async () => {
    const owner = await makeAppUser();
    await makeCommunity(owner, "Chess");
    await community("Hiking");
    const get = async (query: Record<string, string>) =>
      json<CommunitySearchResponse>(await listRoute(request("/api/v1/communities", { token: await tokenFor(owner), query }), ctx()), 200);

    const found = await get({ q: "chess", sort: "popular" });
    expect(found).toMatchObject({ more: false, nextCursor: null, nameCheck: { name: "chess", taken: true } });
    expect(found.communities).toMatchObject([{ name: "Chess", isMember: true, isOwner: true }]);

    const directory = await get({});
    expect(directory.communities).toHaveLength(2);
    expect(directory).not.toHaveProperty("nameCheck");
    expect((await get({ q: "" })).communities).toEqual([]);
  });
});

describe("creating a community with a taken name", () => {
  const create = (name: string) => {
    const form = new FormData();
    form.set("name", name);
    form.set("description", "");
    return createCommunityAction(form);
  };

  it("names the community that has it, unless it is deleted", async () => {
    browser.userId = (await makeUser()).id;
    await community("Board_Games");
    await community("Gone_Club", { deletedAt: new Date() });
    const error = "This community name is already taken.";
    expect(await create("board_games")).toEqual({ error, existing: "Board_Games" });
    expect(await create("gone_club")).toEqual({ error, existing: undefined });
  });
});
