import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET as flairsRoute, POST as addFlairRoute } from "@/app/api/v1/communities/[name]/flairs/route";
import { DELETE as deleteFlairRoute, PATCH as editFlairRoute } from "@/app/api/v1/communities/[name]/flairs/[id]/route";
import { PUT as flairOrderRoute } from "@/app/api/v1/communities/[name]/flairs/order/route";
import { PUT as flairRequiredRoute } from "@/app/api/v1/communities/[name]/flairs/required/route";
import { PUT as postFlairRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/flair/route";
import { GET as settingsRoute } from "@/app/api/v1/communities/[name]/settings/route";
import { GET as communityPostsRoute } from "@/app/api/v1/communities/[name]/posts/route";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { PATCH as editPostRoute } from "@/app/api/v1/posts/[id]/route";
import type { CommunityFlairsResponse, CommunitySettingsResponse, MessageResponse, Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { FLAIR_LIMITS, FLAIR_REQUIRED_MESSAGE } from "@aresocial/shared/validations/flair";
import { COMMUNITY_POST_SORTS } from "@aresocial/shared/validations/api";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { loadCommunityPostsAction } from "@/actions/feed";
import { FEED_PAGE_SIZE, createPost, getCommunityPostsPage, updatePost } from "@/lib/services/posts";
import { createFlair, setFlairRequired, updateFlair } from "@/lib/services/flairs";
import { search } from "@/lib/services/search";
import { expectFail, expectOk, join, makeCommunity, makeModerator, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, patchJson, postJson, putJson, request, tokenFor } from "./api-helpers";

/**
 * Post flairs (#320): who manages them, the required-flair rule, retiring
 * and deleting, moderators changing a post's flair, and the feed filter.
 */

// The feed action reads the web session; these tests browse as a guest.
vi.mock("@/auth", () => ({ auth: async () => null }));

async function setup() {
  const owner = await makeAppUser();
  const member = await makeAppUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  return { owner, member, community, ownerToken: await tokenFor(owner), memberToken: await tokenFor(member) };
}

const base = (name: string) => `/api/v1/communities/${name}`;
const listFlairs = (name: string) => flairsRoute(request(`${base(name)}/flairs`), ctx({ name }));
const addFlair = (name: string, body: unknown, token?: string) => addFlairRoute(postJson(`${base(name)}/flairs`, body, { token }), ctx({ name }));
const editFlair = (name: string, id: string, body: unknown, token?: string) =>
  editFlairRoute(patchJson(`${base(name)}/flairs/${id}`, body, { token }), ctx({ name, id }));
const deleteFlair = (name: string, id: string, token?: string) =>
  deleteFlairRoute(request(`${base(name)}/flairs/${id}`, { token }, { method: "DELETE" }), ctx({ name, id }));
const orderFlairs = (name: string, ids: string[], token?: string) => flairOrderRoute(putJson(`${base(name)}/flairs/order`, { ids }, { token }), ctx({ name }));
const requireFlairs = (name: string, required: boolean, token?: string) =>
  flairRequiredRoute(putJson(`${base(name)}/flairs/required`, { required }, { token }), ctx({ name }));
const setPostFlair = (name: string, id: string, flairId: string | null, token?: string) =>
  postFlairRoute(putJson(`${base(name)}/moderation/posts/${id}/flair`, { flairId }, { token }), ctx({ name, id }));

/** A flair made through the service as the owner. */
async function flair(owner: { id: string }, community: { id: string }, name: string, colorHex: string | null = null) {
  const { id } = expectOk(await createFlair(owner.id, community.id, { name, colorHex }));
  return id;
}

const flairsOf = (communityId: string) =>
  prisma.postFlair.findMany({
    where: { communityId },
    orderBy: { displayOrder: "asc" },
    select: { name: true, colorHex: true, active: true, displayOrder: true },
  });

describe("managing flairs", () => {
  it("adds, renames, recolours, reorders, retires and deletes flairs, logging each change", async () => {
    const { owner, community, ownerToken } = await setup();
    await json<MessageResponse>(await addFlair(community.name, { name: " Question ", colorHex: "#47a0ff" }, ownerToken), 201);
    await json<MessageResponse>(await addFlair(community.name, { name: "Event" }, ownerToken), 201);
    expect(await flairsOf(community.id)).toEqual([
      { name: "Question", colorHex: "#47A0FF", active: true, displayOrder: 0 },
      { name: "Event", colorHex: null, active: true, displayOrder: 1 },
    ]);

    const [question, event] = await prisma.postFlair.findMany({ where: { communityId: community.id }, orderBy: { displayOrder: "asc" } });
    await json(await editFlair(community.name, question.id, { name: "Questions", colorHex: "#FF4A47" }, ownerToken), 200);
    await json(await orderFlairs(community.name, [event.id, question.id], ownerToken), 200);
    await json(await editFlair(community.name, event.id, { active: false }, ownerToken), 200);
    expect(await flairsOf(community.id)).toEqual([
      { name: "Event", colorHex: null, active: false, displayOrder: 0 },
      { name: "Questions", colorHex: "#FF4A47", active: true, displayOrder: 1 },
    ]);

    await json(await deleteFlair(community.name, event.id, ownerToken), 200);
    expect(await flairsOf(community.id)).toHaveLength(1);
    const logs = await prisma.modLog.findMany({ where: { communityId: community.id, moderatorId: owner.id, action: "UPDATE_SETTINGS" } });
    // Two adds, an edit, a retirement and a deletion; reordering isn't logged, like rules.
    expect(logs).toHaveLength(5);
  });

  it("lets moderators who can manage settings in, and nobody else", async () => {
    const { community, memberToken } = await setup();
    const settingsMod = await makeAppUser();
    const postsMod = await makeAppUser();
    await makeModerator(settingsMod, community, { canManageSettings: true });
    await makeModerator(postsMod, community, { canManagePosts: true });

    await json(await addFlair(community.name, { name: "Notes" }, await tokenFor(settingsMod)), 201);
    expect(await errorCode(await addFlair(community.name, { name: "Mine" }, await tokenFor(postsMod)), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await addFlair(community.name, { name: "Mine" }, memberToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await addFlair(community.name, { name: "Mine" }), 401)).toBe("UNAUTHORIZED");

    const [notes] = await prisma.postFlair.findMany({ where: { communityId: community.id } });
    expect(await errorCode(await editFlair(community.name, notes.id, { name: "Hacked" }, memberToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await deleteFlair(community.name, notes.id, memberToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await requireFlairs(community.name, true, memberToken), 403)).toBe("FORBIDDEN");
  });

  it("refuses duplicate names (ignoring case), bad colours, too many flairs and flairs on profiles", async () => {
    const { owner, community, ownerToken } = await setup();
    await flair(owner, community, "Question");
    expect(await errorCode(await addFlair(community.name, { name: "QUESTION" }, ownerToken), 409)).toBe("CONFLICT");
    expect(await errorCode(await addFlair(community.name, { name: "Red", colorHex: "red" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await addFlair(community.name, { name: "x".repeat(FLAIR_LIMITS.nameMax + 1) }, ownerToken), 400)).toBe("INVALID");

    for (let i = 1; i < FLAIR_LIMITS.perCommunityMax; i++) await flair(owner, community, `Flair ${i}`);
    expect(await errorCode(await addFlair(community.name, { name: "One more" }, ownerToken), 409)).toBe("CONFLICT");

    const profile = await prisma.community.create({ data: { name: `u_${Date.now().toString(36)}`, ownerId: owner.id, isUserProfile: true } });
    expectFail(await createFlair(owner.id, profile.id, { name: "Nope" }), "INVALID");
  });

  it("refuses an order that isn't exactly the current flairs, and gives new ones their own positions (#381)", async () => {
    const { owner, community, ownerToken } = await setup();
    await Promise.all(["A", "B", "C"].map((name) => flair(owner, community, name)));
    const before = await flairsOf(community.id);
    expect(before.map((f) => f.displayOrder)).toEqual([0, 1, 2]);

    const [a, b, c] = (await prisma.postFlair.findMany({ where: { communityId: community.id }, orderBy: { displayOrder: "asc" } })).map((f) => f.id);
    for (const ids of [[b, a], [b, a, a], [b, a, crypto.randomUUID()], []]) {
      expect(await errorCode(await orderFlairs(community.name, ids, ownerToken), 409)).toBe("CONFLICT");
    }
    expect(await flairsOf(community.id)).toEqual(before);
    await json(await orderFlairs(community.name, [c, b, a], ownerToken), 200);
    expect((await flairsOf(community.id)).map((f) => f.name)).toEqual(before.map((f) => f.name).reverse());
  });

  it("deletes a flair only while no post uses it; one in use can be retired", async () => {
    const { owner, community, ownerToken } = await setup();
    const used = await flair(owner, community, "Used");
    expectOk(await createPost(owner.id, { title: "Flaired post", body: "Body", communityId: community.id, flairId: used }));
    expect(await errorCode(await deleteFlair(community.name, used, ownerToken), 409)).toBe("CONFLICT");
    await json(await editFlair(community.name, used, { active: false }, ownerToken), 200);
    expect(await prisma.postFlair.count({ where: { id: used } })).toBe(1);
  });

  it("shows every flair with its post count in settings, and only active ones to authors", async () => {
    const { owner, community, ownerToken } = await setup();
    const kept = await flair(owner, community, "Kept", "#08B785");
    const retired = await flair(owner, community, "Retired");
    expectOk(await createPost(owner.id, { title: "Flaired post", body: "Body", communityId: community.id, flairId: kept }));
    expectOk(await updateFlair(owner.id, community.id, retired, { active: false }));

    const settings = await json<CommunitySettingsResponse>(await settingsRoute(request(`${base(community.name)}/settings`, { token: ownerToken }), ctx({ name: community.name })), 200);
    expect(settings.flairRequired).toBe(false);
    expect(settings.flairs).toEqual([
      { id: kept, name: "Kept", colorHex: "#08B785", active: true, displayOrder: 0, postCount: 1 },
      { id: retired, name: "Retired", colorHex: null, active: false, displayOrder: 1, postCount: 0 },
    ]);
    expect(await json<CommunityFlairsResponse>(await listFlairs(community.name), 200)).toEqual({
      flairs: [{ id: kept, name: "Kept", colorHex: "#08B785" }],
      required: false,
    });
  });
});

describe("the required-flair rule", () => {
  it("needs an active flair before it can be switched on", async () => {
    const { owner, community, ownerToken } = await setup();
    expect(await errorCode(await requireFlairs(community.name, true, ownerToken), 400)).toBe("INVALID");
    await flair(owner, community, "Question");
    await json(await requireFlairs(community.name, true, ownerToken), 200);
    expect(await json<CommunityFlairsResponse>(await listFlairs(community.name), 200)).toMatchObject({ required: true });
  });

  it("refuses new posts without a flair, with a retired one or with another community's, on the web and in the app", async () => {
    const { owner, member, community, memberToken } = await setup();
    const question = await flair(owner, community, "Question");
    const retired = await flair(owner, community, "Old");
    expectOk(await updateFlair(owner.id, community.id, retired, { active: false }));
    expectOk(await setFlairRequired(owner.id, community.id, true));
    const other = await makeCommunity(owner);
    const foreign = await flair(owner, other, "Elsewhere");

    const post = (flairId?: string | null) => createPost(member.id, { title: "A post", body: "Body", communityId: community.id, flairId });
    expect(await post()).toMatchObject({ ok: false, code: "INVALID", error: FLAIR_REQUIRED_MESSAGE });
    expectFail(await post(""), "INVALID");
    expectFail(await post(retired), "INVALID");
    expectFail(await post(foreign), "INVALID");
    expectOk(await post(question));

    const body = { title: "From the app", content: { type: "doc", content: [] }, communityId: community.id };
    expect(await errorCode(await createPostRoute(postJson("/api/v1/posts", body, { token: memberToken })), 400)).toBe("INVALID");
    const created = await json<FeedPostData>(await createPostRoute(postJson("/api/v1/posts", { ...body, flairId: question }, { token: memberToken })), 201);
    expect(created.flair).toEqual({ id: question, name: "Question", colorHex: null });
  });

  it("stops applying when every flair is retired", async () => {
    const { owner, member, community } = await setup();
    const only = await flair(owner, community, "Only");
    expectOk(await setFlairRequired(owner.id, community.id, true));
    expectOk(await updateFlair(owner.id, community.id, only, { active: false }));
    expectOk(await createPost(member.id, { title: "No flair", body: "Body", communityId: community.id }));
  });
});

describe("a post's flair", () => {
  it("can be changed or removed by its author, who keeps a retired flair but can't pick one", async () => {
    const { owner, member, community, memberToken } = await setup();
    const a = await flair(owner, community, "A");
    const b = await flair(owner, community, "B");
    const post = await makePost(member, community);
    const edit = (flairId?: string | null) => updatePost(member.id, post.id, { title: "Edited", body: "Body", flairId });
    const flairOf = async () => (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).flairId;

    expectOk(await edit(a));
    expect(await flairOf()).toBe(a);
    expectOk(await updateFlair(owner.id, community.id, a, { active: false }));
    expectOk(await edit()); // left out: unchanged
    expectOk(await edit(a)); // keeping a retired flair is fine
    expect(await flairOf()).toBe(a);
    expectOk(await edit(b));
    expectFail(await edit(a), "INVALID"); // can't go back to it
    expectOk(await edit(null));
    expect(await flairOf()).toBeNull();

    const edited = await json<FeedPostData>(
      await editPostRoute(patchJson(`/api/v1/posts/${post.id}`, { title: "Via app", content: { type: "doc", content: [] }, flairId: b }, { token: memberToken }), ctx({ id: post.id })),
      200
    );
    expect(edited.flair?.id).toBe(b);
  });

  it("can be changed by moderators who manage posts, and the change is logged", async () => {
    const { owner, member, community, memberToken } = await setup();
    const question = await flair(owner, community, "Question");
    const post = await makePost(member, community);
    const postsMod = await makeAppUser();
    const settingsMod = await makeAppUser();
    await makeModerator(postsMod, community, { canManagePosts: true });
    await makeModerator(settingsMod, community, { canManageSettings: true });

    expect(await errorCode(await setPostFlair(community.name, post.id, question, memberToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await setPostFlair(community.name, post.id, question, await tokenFor(settingsMod)), 403)).toBe("FORBIDDEN");
    await json(await setPostFlair(community.name, post.id, question, await tokenFor(postsMod)), 200);
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).flairId).toBe(question);

    const log = await prisma.modLog.findFirstOrThrow({ where: { communityId: community.id, action: "CHANGE_POST_FLAIR" } });
    expect(log).toMatchObject({ moderatorId: postsMod.id, targetPostId: post.id, targetUserId: member.id, details: { from: null, to: question } });
  });
});

describe("filtering by flair", () => {
  it("keeps one flair's posts in a community feed, pins included", async () => {
    const { owner, member, community } = await setup();
    const question = await flair(owner, community, "Question");
    const event = await flair(owner, community, "Event");
    const q1 = expectOk(await createPost(member.id, { title: "First question", body: "Body", communityId: community.id, flairId: question }));
    expectOk(await createPost(member.id, { title: "An event", body: "Body", communityId: community.id, flairId: event }));
    expectOk(await createPost(member.id, { title: "No flair", body: "Body", communityId: community.id }));
    await prisma.post.update({ where: { id: q1.postId }, data: { isPinned: true } });

    const page = expectOk(await getCommunityPostsPage(community.id, "new", null, null, question));
    expect(page.items.map((p) => p.title)).toEqual(["First question"]);

    const api = await json<Page<FeedPostData>>(
      await communityPostsRoute(request(`${base(community.name)}/posts`, { query: { flair: event } }), ctx({ name: community.name })),
      200
    );
    expect(api.items.map((p) => p.title)).toEqual(["An event"]);
    const all = expectOk(await getCommunityPostsPage(community.id, "new", null));
    expect(all.items).toHaveLength(3);
  });

  it.each(COMMUNITY_POST_SORTS)("pages a flair to its last post in %s order, over the API and on the web (#359)", async (sort) => {
    const { owner, member, community } = await setup();
    const question = await flair(owner, community, "Question");
    const event = await flair(owner, community, "Event");
    const start = Date.now() - 86_400_000;
    // Two full batches and a bit; votes tie often, so the id has to break ties.
    const count = 2 * FEED_PAGE_SIZE + 5;
    const rows = Array.from({ length: count }, (_, i) => ({ flairId: question, i, isPinned: i === 3 }));
    const others = Array.from({ length: 5 }, (_, i) => ({ flairId: i % 2 ? event : null, i: count + i, isPinned: false }));
    await prisma.post.createMany({
      data: [...rows, ...others].map(({ flairId, i, isPinned }) => ({
        title: `Post ${i}`,
        userId: member.id,
        communityId: community.id,
        status: "PUBLISHED" as const,
        flairId,
        isPinned,
        upvotes: i % 4,
        downvotes: i % 3,
        createdAt: new Date(start + i * 1000),
      })),
    });
    const expected = await prisma.post.findMany({ where: { flairId: question }, select: { id: true, isPinned: true } });
    const pinned = expected.find((p) => p.isPinned)!.id;

    const overApi = async (cursor?: string) =>
      json<Page<FeedPostData>>(
        await communityPostsRoute(
          request(`${base(community.name)}/posts`, { query: { sort, flair: question, ...(cursor && { cursor }) } }),
          ctx({ name: community.name })
        ),
        200
      );
    // The web renders the first batch on the server and loads the rest through the action.
    const onWeb = async (cursor?: string) =>
      expectOk(
        cursor
          ? await loadCommunityPostsAction(community.id, sort, cursor, question)
          : await getCommunityPostsPage(community.id, sort, null, null, question)
      );

    for (const load of [overApi, onWeb]) {
      const pages = [await load()];
      while (pages.at(-1)!.nextCursor && pages.length < 10) pages.push(await load(pages.at(-1)!.nextCursor!));
      const ids = pages.map((p) => p.items.map((i) => i.id));
      expect(ids.map((batch) => batch.length)).toEqual([FEED_PAGE_SIZE + 1, FEED_PAGE_SIZE, 4]);
      expect(ids[0][0]).toBe(pinned);
      expect(ids.flat().sort()).toEqual(expected.map((p) => p.id).sort());
    }
  });

  it("refuses a cursor from another flair, sort or community", async () => {
    const { owner, member, community } = await setup();
    const question = await flair(owner, community, "Question");
    const event = await flair(owner, community, "Event");
    await prisma.post.createMany({
      data: Array.from({ length: FEED_PAGE_SIZE + 1 }, (_, i) => ({
        title: `Post ${i}`,
        userId: member.id,
        communityId: community.id,
        status: "PUBLISHED" as const,
        flairId: question,
      })),
    });
    const { nextCursor } = expectOk(await getCommunityPostsPage(community.id, "top", null, null, question));
    expect(nextCursor).not.toBeNull();
    expectOk(await getCommunityPostsPage(community.id, "top", null, nextCursor, question));

    const other = await makeCommunity(owner);
    expectFail(await getCommunityPostsPage(community.id, "top", null, nextCursor, event), "INVALID");
    expectFail(await getCommunityPostsPage(community.id, "top", null, nextCursor), "INVALID");
    expectFail(await getCommunityPostsPage(community.id, "controversial", null, nextCursor, question), "INVALID");
    expectFail(await getCommunityPostsPage(other.id, "top", null, nextCursor, question), "INVALID");
  });

  it("supports flair: in search, together with in:", async () => {
    const { owner, member, community } = await setup();
    const lost = await flair(owner, community, "Lost & Found");
    expectOk(await createPost(member.id, { title: "Lost umbrella", body: "Blue", communityId: community.id, flairId: lost }));
    expectOk(await createPost(member.id, { title: "Umbrella sale", body: "Cheap", communityId: community.id }));

    const run = async (q: string) => {
      const result = expectOk(await search(parseSearchParams({ q }), { viewerId: null, ip: "10.3.0.1" }));
      if (result.type !== "posts") throw new Error(`expected posts, got ${result.type}`);
      return { titles: result.items.map((p) => p.title).sort(), operators: result.operators.map((o) => o.kind) };
    };
    expect(await run(`umbrella in:${community.name} flair:"lost & found"`)).toEqual({ titles: ["Lost umbrella"], operators: ["community", "flair"] });
    expect((await run(`umbrella in:${community.name}`)).titles).toEqual(["Lost umbrella", "Umbrella sale"]);
  });
});
