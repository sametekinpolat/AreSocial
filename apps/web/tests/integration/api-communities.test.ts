import { describe, expect, it } from "vitest";
import { CommunityStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DIRECTORY_PAGE_SIZE } from "@/lib/services/communities";
import { GET as listRoute, POST as createRoute } from "@/app/api/v1/communities/route";
import { GET as getCommunityRoute } from "@/app/api/v1/communities/[name]/route";
import { PUT as membershipRoute } from "@/app/api/v1/communities/[name]/membership/route";
import { POST as inviteRoute } from "@/app/api/v1/communities/[name]/invites/route";
import { POST as createEventRoute } from "@/app/api/v1/communities/[name]/events/route";
import { PUT as rsvpRoute } from "@/app/api/v1/events/[id]/rsvp/route";
import { GET as getPostRoute } from "@/app/api/v1/posts/[id]/route";
import type {
  CommunitiesResponse,
  CommunityResponse,
  CreateCommunityResponse,
  CreateEventResponse,
  MembershipResponse,
  MessageResponse,
  RsvpResponse,
} from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { hoursFromNow, join, makeCommunity, makeModerator } from "./factories";
import { ctx, errorCode, json, makeAppUser, postJson, putJson, request, tokenFor } from "./api-helpers";

/** Communities and events for the mobile app (#163): directory, create, join, invite, schedule, RSVP. */

const list = (token?: string) => listRoute(request("/api/v1/communities", { token }), ctx());
const create = (body: unknown, token?: string) => createRoute(postJson("/api/v1/communities", body, { token }), ctx());
const membership = (name: string, member: unknown, token?: string) =>
  membershipRoute(putJson(`/api/v1/communities/${name}/membership`, { member }, { token }), ctx({ name }));
const invite = (name: string, username: unknown, token?: string) =>
  inviteRoute(postJson(`/api/v1/communities/${name}/invites`, { username }, { token }), ctx({ name }));
const schedule = (name: string, body: Record<string, unknown>, token?: string) =>
  createEventRoute(postJson(`/api/v1/communities/${name}/events`, body, { token }), ctx({ name }));
const rsvp = (id: string, going: unknown, token?: string) =>
  rsvpRoute(putJson(`/api/v1/events/${id}/rsvp`, { going }, { token }), ctx({ id }));

const eventBody = (overrides: Record<string, unknown> = {}) => ({
  title: "Study night",
  description: "Bring snacks",
  startTime: hoursFromNow(24),
  endTime: hoursFromNow(26),
  ...overrides,
});

async function setup() {
  const owner = await makeAppUser();
  const user = await makeAppUser();
  const community = await makeCommunity(owner);
  return { owner, user, community, ownerToken: await tokenFor(owner), token: await tokenFor(user) };
}

describe("GET /api/v1/communities", () => {
  it("lists communities with the viewer's membership and ownership", async () => {
    const { owner, community, ownerToken, token } = await setup();
    const other = await makeCommunity(owner);

    const guest = await json<CommunitiesResponse>(await list(), 200);
    const row = guest.communities.find((c) => c.id === community.id);
    expect(row).toMatchObject({ name: community.name, memberCount: 1, postCount: 0, isMember: false, isOwner: false });
    expect(row).not.toHaveProperty("ownerId");

    const mine = await json<CommunitiesResponse>(await list(ownerToken), 200);
    expect(mine.communities.find((c) => c.id === other.id)).toMatchObject({ isMember: true, isOwner: true });

    await membership(community.name, true, token);
    const theirs = await json<CommunitiesResponse>(await list(token), 200);
    expect(theirs.communities.find((c) => c.id === community.id)).toMatchObject({ isMember: true, isOwner: false, memberCount: 2 });
  });

  it("leaves out profile communities", async () => {
    const { owner } = await setup();
    await prisma.community.create({ data: { name: `u_${owner.id.slice(0, 8)}`, ownerId: owner.id, isUserProfile: true } });
    const { communities } = await json<CommunitiesResponse>(await list(), 200);
    expect(communities.some((c) => c.name === `u_${owner.id.slice(0, 8)}`)).toBe(false);
  });
});

describe("GET /api/v1/communities?joined=true (#426)", () => {
  const joinedList = (token?: string, query = "joined=true") => listRoute(request(`/api/v1/communities?${query}`, { token }), ctx());

  it("lists every community you're in on one page, closed ones included", async () => {
    const { owner, user, token } = await setup();
    const mine = await prisma.community.createManyAndReturn({
      data: Array.from({ length: DIRECTORY_PAGE_SIZE + 1 }, (_, i) => ({
        name: `joined_${i}`,
        ownerId: owner.id,
        status: i === 0 ? CommunityStatus.CLOSED : CommunityStatus.ACTIVE,
      })),
    });
    const profile = await prisma.community.create({ data: { name: `u_${user.id.slice(0, 8)}`, ownerId: user.id, isUserProfile: true } });
    await prisma.communityMember.createMany({ data: [...mine, profile].map((c) => ({ userId: user.id, communityId: c.id })) });

    const { communities, nextCursor } = await json<CommunitiesResponse>(await joinedList(token), 200);
    expect(nextCursor).toBeNull();
    expect(communities.map((c) => c.id).sort()).toEqual(mine.map((c) => c.id).sort());
    expect(communities.every((c) => c.isMember && !c.isOwner)).toBe(true);
    expect(communities.filter((c) => c.isClosed).map((c) => c.name)).toEqual(["joined_0"]);
  });

  it("refuses guests and nonsense, and joined=false is the normal list", async () => {
    const { community } = await setup();
    expect(await errorCode(await joinedList(), 401)).toBe("UNAUTHORIZED");
    expect((await joinedList(undefined, "joined=maybe")).status).toBe(400);
    const { communities } = await json<CommunitiesResponse>(await joinedList(undefined, "joined=false"), 200);
    expect(communities.map((c) => c.id)).toContain(community.id);
  });
});

describe("POST /api/v1/communities", () => {
  it("creates a community owned and moderated by the creator", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    expect(await json<CreateCommunityResponse>(await create({ name: "Trail_Running", description: "Run" }, token), 201)).toEqual({
      name: "Trail_Running",
    });

    const read = await json<CommunityResponse>(
      await getCommunityRoute(request("/api/v1/communities/Trail_Running", { token }), ctx({ name: "Trail_Running" })),
      200
    );
    expect(read.community).toMatchObject({ ownerId: user.id, memberCount: 1, description: "Run", isNsfw: false });
    expect(read.viewer).toMatchObject({ isMember: true, canManageSettings: true, canManagePosts: true });
  });

  it("refuses taken names, invalid names and guests", async () => {
    const { community, token } = await setup();
    expect(await errorCode(await create({ name: community.name }, token), 409)).toBe("CONFLICT");
    expect(await errorCode(await create({ name: "no spaces" }, token), 400)).toBe("INVALID");
    expect(await errorCode(await create({ name: "ab" }, token), 400)).toBe("INVALID");
    expect(await errorCode(await create({ name: "Fine_Name" }), 401)).toBe("UNAUTHORIZED");
  });
});

describe("PUT /api/v1/communities/{name}/membership", () => {
  it("joins and leaves, and is safe to retry", async () => {
    const { user, community, token } = await setup();

    expect(await json<MembershipResponse>(await membership(community.name, true, token), 200)).toEqual({ isMember: true, memberCount: 2 });
    expect(await json<MembershipResponse>(await membership(community.name, true, token), 200)).toEqual({ isMember: true, memberCount: 2 });

    const read = await json<CommunityResponse>(
      await getCommunityRoute(request(`/api/v1/communities/${community.name}`, { token }), ctx({ name: community.name })),
      200
    );
    expect(read.viewer.isMember).toBe(true);

    expect(await json<MembershipResponse>(await membership(community.name, false, token), 200)).toEqual({ isMember: false, memberCount: 1 });
    expect(await json<MembershipResponse>(await membership(community.name, false, token), 200)).toEqual({ isMember: false, memberCount: 1 });
    expect(await prisma.communityMember.count({ where: { userId: user.id } })).toBe(0);
  });

  it("won't let the owner leave", async () => {
    const { community, ownerToken } = await setup();
    expect(await errorCode(await membership(community.name, false, ownerToken), 409)).toBe("CONFLICT");
  });

  it("answers 404, 400 and 401 as it should", async () => {
    const { community, token } = await setup();
    expect(await errorCode(await membership("nope_nope", true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await membership(community.name, "yes", token), 400)).toBe("INVALID");
    expect(await errorCode(await membership(community.name, true), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/communities/{name}/invites", () => {
  it("lets a member invite someone, and notifies them", async () => {
    const { owner, user, community, ownerToken } = await setup();
    expect(await json<MessageResponse>(await invite(community.name, `@${user.username}`, ownerToken), 201)).toEqual({
      message: `Invite sent to ${user.username}.`,
    });
    expect(await prisma.notification.findMany({ where: { userId: user.id } })).toEqual([
      expect.objectContaining({ actorId: owner.id, type: "COMMUNITY_INVITE" }),
    ]);
    expect(await errorCode(await invite(community.name, user.username, ownerToken), 409)).toBe("CONFLICT");
  });

  it("refuses non-members, unknown users, members and guests", async () => {
    const { owner, user, community, ownerToken, token } = await setup();
    const third = await makeAppUser();
    expect(await errorCode(await invite(community.name, third.username, token), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await invite(community.name, "nobody_here_x", ownerToken), 404)).toBe("NOT_FOUND");
    await join(user, community);
    expect(await errorCode(await invite(community.name, user.username, ownerToken), 409)).toBe("CONFLICT");
    expect(await errorCode(await invite(community.name, owner.username, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await invite(community.name, "", ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await invite(community.name, third.username), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/communities/{name}/events", () => {
  it("lets a post moderator schedule an event with a pinned announcement", async () => {
    const { community, ownerToken } = await setup();
    const { eventId, postId } = await json<CreateEventResponse>(await schedule(community.name, eventBody(), ownerToken), 201);

    const post = await json<FeedPostData>(await getPostRoute(request(`/api/v1/posts/${postId}`, { token: ownerToken }), ctx({ id: postId })), 200);
    expect(post).toMatchObject({ title: "[Event] Study night", isPinned: true, event: { id: eventId, participantCount: 0 } });

    const read = await json<CommunityResponse>(
      await getCommunityRoute(request(`/api/v1/communities/${community.name}`), ctx({ name: community.name })),
      200
    );
    expect(read.events).toEqual([expect.objectContaining({ id: eventId, postId, title: "Study night" })]);
  });

  it("refuses members without post permission, bad times and guests", async () => {
    const { user, community, ownerToken, token } = await setup();
    await join(user, community);
    expect(await errorCode(await schedule(community.name, eventBody(), token), 403)).toBe("FORBIDDEN");

    const settingsMod = await makeAppUser();
    await makeModerator(settingsMod, community, { canManageSettings: true });
    expect(await errorCode(await schedule(community.name, eventBody(), await tokenFor(settingsMod)), 403)).toBe("FORBIDDEN");

    expect(await errorCode(await schedule(community.name, eventBody({ startTime: hoursFromNow(-1) }), ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await schedule(community.name, eventBody({ endTime: hoursFromNow(1) }), ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await schedule(community.name, eventBody({ title: "" }), ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await schedule("nope_nope", eventBody(), ownerToken), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await schedule(community.name, eventBody()), 401)).toBe("UNAUTHORIZED");
    expect(await prisma.event.count({ where: { communityId: community.id } })).toBe(0);
  });
});

describe("where an event was posted from (#412)", () => {
  it("records the announcement with the app's session, address and port", async () => {
    const { owner, community, ownerToken } = await setup();
    const session = await prisma.mobileSession.findFirstOrThrow({ where: { userId: owner.id } });
    const req = postJson(`/api/v1/communities/${community.name}/events`, eventBody(), { token: ownerToken, ip: "198.51.100.4" });
    req.headers.set("x-client-port", "40001");

    const { postId } = await json<CreateEventResponse>(await createEventRoute(req, ctx({ name: community.name })), 201);
    const recorded = await prisma.contentOrigin.findMany({ where: { targetId: postId } });
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      action: "POST_CREATE",
      userId: owner.id,
      client: "MOBILE",
      mobileSessionId: session.id,
      webSessionId: null,
      ip: "198.51.100.4",
      port: 40001,
    });
  });
});

describe("PUT /api/v1/events/{id}/rsvp", () => {
  async function withEvent() {
    const s = await setup();
    const { eventId, postId } = await json<CreateEventResponse>(await schedule(s.community.name, eventBody(), s.ownerToken), 201);
    return { ...s, eventId, postId };
  }

  it("sets and clears an RSVP, safe to retry, and shows it on the post", async () => {
    const { eventId, postId, token } = await withEvent();

    expect(await json<RsvpResponse>(await rsvp(eventId, true, token), 200)).toEqual({ going: true, participantCount: 1 });
    expect(await json<RsvpResponse>(await rsvp(eventId, true, token), 200)).toEqual({ going: true, participantCount: 1 });

    const post = await json<FeedPostData>(await getPostRoute(request(`/api/v1/posts/${postId}`, { token }), ctx({ id: postId })), 200);
    expect(post.event).toMatchObject({ isParticipating: true, participantCount: 1 });

    expect(await json<RsvpResponse>(await rsvp(eventId, false, token), 200)).toEqual({ going: false, participantCount: 0 });
    expect(await json<RsvpResponse>(await rsvp(eventId, false, token), 200)).toEqual({ going: false, participantCount: 0 });
  });

  it("refuses ended events", async () => {
    const { eventId, token } = await withEvent();
    await prisma.event.update({ where: { id: eventId }, data: { startTime: new Date(Date.now() - 7_200_000), endTime: new Date(Date.now() - 3_600_000) } });
    expect(await errorCode(await rsvp(eventId, true, token), 409)).toBe("CONFLICT");
  });

  it("answers 404, 400 and 401 as it should", async () => {
    const { eventId, token } = await withEvent();
    expect(await errorCode(await rsvp(crypto.randomUUID(), true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await rsvp("not-a-uuid", true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await rsvp(eventId, 1, token), 400)).toBe("INVALID");
    expect(await errorCode(await rsvp(eventId, true), 401)).toBe("UNAUTHORIZED");
  });
});
