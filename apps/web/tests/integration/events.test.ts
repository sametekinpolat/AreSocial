import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createEvent, getUpcomingEvents, toggleRsvp } from "@/lib/services/events";
import { getPost } from "@/lib/services/posts";
import { expectFail, expectOk, hoursFromNow, join, makeCommunity, makeModerator, makeUser } from "./factories";

async function setup() {
  const owner = await makeUser();
  const member = await makeUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  const input = (overrides: Record<string, unknown> = {}) => ({
    communityId: community.id,
    communityName: community.name,
    title: "Study night",
    description: "Bring snacks",
    startTime: hoursFromNow(24),
    endTime: hoursFromNow(26),
    ...overrides,
  });
  return { owner, member, community, input };
}

describe("createEvent", () => {
  it("creates the event, a pinned announcement and notifications for the other members", async () => {
    const { owner, member, community, input } = await setup();

    const { eventId } = expectOk(await createEvent(owner.id, input()));

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event).toMatchObject({ communityId: community.id, creatorId: owner.id, title: "Study night" });

    const post = await getPost(event.postId!, null);
    expect(post).toMatchObject({ title: "[Event] Study night", isPinned: true, upvotes: 1 });
    expect(post?.body).toContain("Bring snacks");
    expect(post?.event).toMatchObject({ id: eventId, participantCount: 0 });

    expect(await prisma.notification.findMany()).toEqual([
      expect.objectContaining({ userId: member.id, actorId: owner.id, type: "COMMUNITY_EVENT", postId: event.postId }),
    ]);
  });

  it("requires a moderator with canManagePosts", async () => {
    const { community, member, input } = await setup();
    const settingsMod = await makeUser();
    const postsMod = await makeUser();
    await makeModerator(settingsMod, community, { canManageSettings: true });
    await makeModerator(postsMod, community, { canManagePosts: true });

    expectFail(await createEvent(member.id, input()), "FORBIDDEN");
    expectFail(await createEvent(settingsMod.id, input()), "FORBIDDEN");
    expectOk(await createEvent(postsMod.id, input()));
  });

  it("rejects past or backwards times", async () => {
    const { owner, input } = await setup();
    expectFail(await createEvent(owner.id, input({ startTime: hoursFromNow(-1) })), "INVALID");
    expectFail(await createEvent(owner.id, input({ endTime: hoursFromNow(1) })), "INVALID");
    expect(await prisma.event.count()).toBe(0);
  });
});

describe("RSVPs", () => {
  it("toggles attendance and shows it to the viewer", async () => {
    const { owner, member, community, input } = await setup();
    const { eventId } = expectOk(await createEvent(owner.id, input()));

    expect(expectOk(await toggleRsvp(member.id, eventId)).going).toBe(true);
    expect(await getUpcomingEvents(community.id, member.id)).toEqual([
      expect.objectContaining({ id: eventId, participantCount: 1, isParticipating: true }),
    ]);
    expect((await getUpcomingEvents(community.id, owner.id))[0].isParticipating).toBe(false);

    expect(expectOk(await toggleRsvp(member.id, eventId)).going).toBe(false);
    expect((await getUpcomingEvents(community.id, member.id))[0].participantCount).toBe(0);
  });

  it("refuses RSVPs to ended events and hides them from upcoming", async () => {
    const { owner, member, community } = await setup();
    const ended = await prisma.event.create({
      data: {
        communityId: community.id,
        creatorId: owner.id,
        title: "Yesterday",
        startTime: new Date(hoursFromNow(-26)),
        endTime: new Date(hoursFromNow(-24)),
      },
    });

    expectFail(await toggleRsvp(member.id, ended.id), "CONFLICT");
    expectFail(await toggleRsvp(member.id, "00000000-0000-0000-0000-000000000000"), "NOT_FOUND");
    expect(await getUpcomingEvents(community.id, member.id)).toEqual([]);
  });
});
