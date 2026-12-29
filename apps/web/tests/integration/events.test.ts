import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { createEvent, getUpcomingEvents, notifyEventMembers, setRsvp } from "@/lib/services/events";
import { cancelAccountDeletion } from "@/lib/services/account-deletion";
import { getCommunityReports, getModerationPanel, removePost, resolveReportWithAction, setPostPinned } from "@/lib/services/moderation";
import { deletePost, getCommunityPosts, getHomeFeed } from "@/lib/services/posts";
import { restorePost } from "@/lib/services/removed-content";
import { getPlatformReports, reportPost, reviewPlatformReport } from "@/lib/services/reports";
import { enqueueEventNotifications } from "@/lib/media/queue";

// The fan-out runs on the worker (#204); tests run it by calling notifyEventMembers.
vi.mock("@/lib/media/queue", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/queue")>()),
  enqueueEventNotifications: vi.fn(async () => {}),
}));
import { getPost } from "@/lib/services/posts";
import { signalUnread } from "@/lib/realtime/bus";
import { expectFail, expectOk, hoursFromNow, join, makeCommunity, makeGlobalModerator, makeModerator, makePost, makeUser } from "./factories";

vi.mock("@/lib/realtime/bus", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/realtime/bus")>()),
  signalUnread: vi.fn(async () => {}),
}));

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
  it("creates the event and a pinned announcement, and queues the members' notifications", async () => {
    const { owner, member, community, input } = await setup();

    const { eventId } = expectOk(await createEvent(owner.id, input()));

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event).toMatchObject({ communityId: community.id, creatorId: owner.id, title: "Study night" });

    const post = await getPost(event.postId!, null);
    expect(post).toMatchObject({ title: "[Event] Study night", isPinned: true, upvotes: 1 });
    expect(post?.event).toMatchObject({ id: eventId, participantCount: 0 });

    // #204: nothing is written in the request; the worker does it.
    expect(enqueueEventNotifications).toHaveBeenCalledWith(eventId);
    expect(await prisma.notification.count()).toBe(0);
    expect(await notifyEventMembers(eventId)).toEqual({ notified: 1 });
    expect(await prisma.notification.findMany()).toEqual([
      expect.objectContaining({ userId: member.id, actorId: owner.id, type: "COMMUNITY_EVENT", postId: event.postId }),
    ]);
  });

  it("writes only the description into the announcement, as rich text, never the times (#203)", async () => {
    const { owner, input } = await setup();
    const { postId } = expectOk(await createEvent(owner.id, input()));

    const post = await getPost(postId, null);
    expect(post?.body).toBe("Bring snacks");
    expect(post?.content).toMatchObject({ type: "doc", content: [{ type: "paragraph" }] });
    expect(post?.body).not.toMatch(/Start|End|AM|PM/);

    const { postId: bare } = expectOk(await createEvent(owner.id, input({ description: "" })));
    expect(await getPost(bare, null)).toMatchObject({ body: null, content: null, excerpt: "" });
  });

  it("notifies every member in batches, once, even when run again", async () => {
    const { owner, community, input } = await setup();
    for (let i = 0; i < 6; i++) await join(await makeUser(), community);
    const { eventId } = expectOk(await createEvent(owner.id, input()));

    expect(await notifyEventMembers(eventId, { batchSize: 2 })).toEqual({ notified: 7 });
    // A retried job skips members already notified.
    expect(await notifyEventMembers(eventId, { batchSize: 3 })).toEqual({ notified: 0 });
    expect(await prisma.notification.count({ where: { type: "COMMUNITY_EVENT" } })).toBe(7);
    expect(await prisma.notification.count({ where: { userId: owner.id } })).toBe(0);
  });

  it("notifies in the request when the queue can't be reached", async () => {
    const { owner, member, input } = await setup();
    vi.mocked(enqueueEventNotifications).mockRejectedValueOnce(new Error("Redis down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expectOk(await createEvent(owner.id, input()));
    expect(await prisma.notification.findMany({ select: { userId: true } })).toEqual([{ userId: member.id }]);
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
  it("sets attendance, shows it to the viewer, and the same value twice changes nothing (#370)", async () => {
    const { owner, member, community, input } = await setup();
    const { eventId } = expectOk(await createEvent(owner.id, input()));

    for (let i = 0; i < 2; i++) {
      expect(expectOk(await setRsvp(member.id, eventId, true))).toMatchObject({ going: true, participantCount: 1 });
    }
    expect(await getUpcomingEvents(community.id, member.id)).toEqual([
      expect.objectContaining({ id: eventId, participantCount: 1, isParticipating: true }),
    ]);
    expect((await getUpcomingEvents(community.id, owner.id))[0].isParticipating).toBe(false);

    for (let i = 0; i < 2; i++) {
      expect(expectOk(await setRsvp(member.id, eventId, false))).toMatchObject({ going: false, participantCount: 0 });
    }
    expect((await getUpcomingEvents(community.id, member.id))[0].participantCount).toBe(0);
  });

  it("gives every event its own participant number, in the list and on cards (#387)", async () => {
    const { owner, member, community, input } = await setup();
    const create = async (title: string, hours: number) =>
      expectOk(await createEvent(owner.id, input({ title, startTime: hoursFromNow(hours), endTime: hoursFromNow(hours + 1) })));
    const empty = await create("Empty", 1);
    const one = await create("One", 2);
    const two = await create("Two", 3);
    await prisma.eventParticipant.createMany({
      data: [
        { eventId: one.eventId, userId: member.id },
        { eventId: two.eventId, userId: member.id },
        { eventId: two.eventId, userId: owner.id },
      ],
    });

    expect((await getUpcomingEvents(community.id, null)).map((e) => [e.id, e.participantCount])).toEqual([
      [empty.eventId, 0],
      [one.eventId, 1],
      [two.eventId, 2],
    ]);
    const cards = await getHomeFeed(null);
    expect(Object.fromEntries(cards.map((p) => [p.id, p.event?.participantCount]))).toEqual({
      [empty.postId]: 0,
      [one.postId]: 1,
      [two.postId]: 2,
    });
  });

  it("refuses RSVPs to ended events and hides them from upcoming", async () => {
    const { owner, member, community } = await setup();
    const ended = await prisma.event.create({
      data: {
        communityId: community.id,
        creatorId: owner.id,
        postId: (await makePost(owner, community)).id,
        title: "Yesterday",
        startTime: new Date(hoursFromNow(-26)),
        endTime: new Date(hoursFromNow(-24)),
      },
    });

    expectFail(await setRsvp(member.id, ended.id, true), "CONFLICT");
    expectFail(await setRsvp(member.id, "00000000-0000-0000-0000-000000000000", true), "NOT_FOUND");
    expect(await getUpcomingEvents(community.id, member.id)).toEqual([]);
  });
});

describe("an event whose announcement is taken down (#411)", () => {
  async function announced() {
    const w = await setup();
    const { eventId, postId } = expectOk(await createEvent(w.owner.id, w.input()));
    expectOk(await setRsvp(w.member.id, eventId, true));
    const listed = async () => (await getUpcomingEvents(w.community.id, w.member.id)).map((e) => e.id);
    expect(await listed()).toEqual([eventId]);
    return { ...w, eventId, postId, listed };
  }
  type World = Awaited<ReturnType<typeof announced>>;

  const pendingReport = async (w: World) => {
    expectOk(await reportPost(w.member.id, w.postId, { category: "SPAM" }));
    return prisma.report.findFirstOrThrow({ where: { postId: w.postId } });
  };

  const ROUTES: Record<string, (w: World) => Promise<unknown>> = {
    "a moderator": async (w) => expectOk(await removePost(w.owner.id, w.postId, w.community.id)),
    "its author": async (w) => expectOk(await deletePost(w.owner.id, w.postId)),
    "a community report": async (w) => {
      const mod = await makeUser();
      await makeModerator(mod, w.community, { canManagePosts: true });
      const report = await pendingReport(w);
      expectOk(await resolveReportWithAction(mod.id, report.id, w.community.id, "none"));
    },
    "a site-wide report": async (w) => {
      const team = await makeUser();
      await makeGlobalModerator(team);
      const report = await pendingReport(w);
      await prisma.report.update({ where: { id: report.id }, data: { platformStatus: "PENDING" } });
      expectOk(await reviewPlatformReport(team.id, report.id, "remove", "Spam"));
    },
  };

  it.each(Object.keys(ROUTES))("by %s isn't listed, takes no RSVPs and notifies nobody, and keeps its data", async (route) => {
    const w = await announced();
    await ROUTES[route](w);

    expect(await w.listed()).toEqual([]);
    for (const going of [true, false]) expectFail(await setRsvp(w.member.id, w.eventId, going), "NOT_FOUND");
    expect(await notifyEventMembers(w.eventId)).toEqual({ notified: 0 });
    expect(await prisma.notification.count({ where: { type: "COMMUNITY_EVENT" } })).toBe(0);
    expect(await prisma.event.findUniqueOrThrow({ where: { id: w.eventId }, include: { participants: true } })).toMatchObject({
      postId: w.postId,
      participants: [{ userId: w.member.id }],
    });
  });

  it("is hidden with an account that takes its content along, and back when that is cancelled", async () => {
    const w = await announced();
    await prisma.user.update({ where: { id: w.owner.id }, data: { deletionScheduledAt: new Date(hoursFromNow(48)), deletionRemovesContent: true } });
    expect(await w.listed()).toEqual([]);
    expectFail(await setRsvp(w.member.id, w.eventId, true), "NOT_FOUND");
    expectOk(await cancelAccountDeletion(w.owner.id));
    expect(await w.listed()).toEqual([w.eventId]);
  });

  it("stops a notification run between two batches, and a restore reaches only the members it missed", async () => {
    const w = await announced();
    for (let i = 0; i < 5; i++) await join(await makeUser(), w.community);
    const mod = await makeUser();
    await makeModerator(mod, w.community, { canManagePosts: true });

    // Removed right after the first batch of two.
    vi.mocked(signalUnread).mockImplementationOnce(async () => {
      await prisma.post.update({
        where: { id: w.postId },
        data: { isDeleted: true, status: "REMOVED", removalLevel: "COMMUNITY", removedAt: new Date(), removedById: mod.id },
      });
    });
    expect(await notifyEventMembers(w.eventId, { batchSize: 2 })).toEqual({ notified: 2 });

    vi.mocked(enqueueEventNotifications).mockClear();
    expectOk(await restorePost(mod.id, w.postId, w.community.id));
    expect(enqueueEventNotifications).toHaveBeenCalledExactlyOnceWith(w.eventId, { again: true });
    expect(await getUpcomingEvents(w.community.id, w.member.id)).toEqual([
      expect.objectContaining({ id: w.eventId, participantCount: 1, isParticipating: true }),
    ]);

    // The first run may still be going: nobody is told twice.
    const runs = await Promise.all([notifyEventMembers(w.eventId), notifyEventMembers(w.eventId)]);
    const members = await prisma.communityMember.count({ where: { communityId: w.community.id, userId: { not: w.owner.id } } });
    expect(runs[0].notified + runs[1].notified).toBe(members - 2);
    const told = await prisma.notification.findMany({ where: { type: "COMMUNITY_EVENT" }, select: { userId: true } });
    expect(told).toHaveLength(members);
    expect(new Set(told.map((n) => n.userId)).size).toBe(members);
  });

  it("notifies nobody when it is restored after it ended", async () => {
    const w = await announced();
    const mod = await makeUser();
    await makeModerator(mod, w.community, { canManagePosts: true });
    expectOk(await removePost(mod.id, w.postId, w.community.id));
    await prisma.event.update({ where: { id: w.eventId }, data: { startTime: new Date(hoursFromNow(-2)), endTime: new Date(hoursFromNow(-1)) } });
    vi.mocked(enqueueEventNotifications).mockClear();
    expectOk(await restorePost(mod.id, w.postId, w.community.id));
    expect(enqueueEventNotifications).not.toHaveBeenCalled();
    expect(await w.listed()).toEqual([]);
  });

  it("is marked for the dialogs, unlike other posts", async () => {
    const w = await announced();
    const plain = await makePost(w.member, w.community);
    const team = await makeUser();
    await makeGlobalModerator(team);
    const report = await pendingReport(w);
    await prisma.report.update({ where: { id: report.id }, data: { platformStatus: "PENDING" } });

    const viewer = { canManagePosts: true, canRestrictUsers: true, canManageSettings: true, canGovernCommunity: true, isGlobalModerator: true };
    const panel = await getModerationPanel(w.community.id, viewer);
    expect(Object.fromEntries(panel.posts.map((p) => [p.id, p.isEvent]))).toEqual({ [w.postId]: true, [plain.id]: false });
    const community = expectOk(await getCommunityReports(team.id, w.community.id, { status: "PENDING" }));
    const site = expectOk(await getPlatformReports(team.id, { status: "PENDING" }));
    expect([community.items[0].post?.isEvent, site.items[0].post?.isEvent]).toEqual([true, true]);
  });
});

describe("pins (#202)", () => {
  it("keeps every community's pins off the home feed's top", async () => {
    const { owner, community, input } = await setup();
    const { postId } = expectOk(await createEvent(owner.id, input()));
    const newer = await makePost(owner, community, "A newer post");

    const home = await getHomeFeed(null);
    expect(home.map((p) => p.id)).toEqual([newer.id, postId]);
    const page = await getCommunityPosts(community.id, "new", null);
    expect(page.map((p) => p.id)).toEqual([postId, newer.id]);
  });

  it("stops pinning an event announcement once the event has ended", async () => {
    const { owner, community, input } = await setup();
    const { eventId, postId } = expectOk(await createEvent(owner.id, input()));
    const newer = await makePost(owner, community, "A newer post");
    await prisma.event.update({
      where: { id: eventId },
      data: { startTime: new Date(hoursFromNow(-3)), endTime: new Date(hoursFromNow(-1)) },
    });

    const page = await getCommunityPosts(community.id, "new", null);
    expect(page.map((p) => [p.id, p.isPinned])).toEqual([
      [newer.id, false],
      [postId, false],
    ]);
  });

  it("caps pins at two: moderators are told, events stop auto-pinning, and extra old pins aren't lost", async () => {
    const { owner, community, input } = await setup();
    const [a, b, c] = [await makePost(owner, community, "Pin A"), await makePost(owner, community, "Pin B"), await makePost(owner, community, "Pin C")];
    expectOk(await setPostPinned(owner.id, a.id, community.id, true));
    expectOk(await setPostPinned(owner.id, b.id, community.id, true));
    expectFail(await setPostPinned(owner.id, c.id, community.id, true), "CONFLICT");

    const { postId } = expectOk(await createEvent(owner.id, input()));
    expect((await prisma.post.findUniqueOrThrow({ where: { id: postId } })).isPinned).toBe(false);

    // A third pin from before the cap: shown as an ordinary post, not dropped.
    await prisma.post.update({ where: { id: c.id }, data: { isPinned: true } });
    const page = await getCommunityPosts(community.id, "new", null);
    expect(page.slice(0, 2).map((p) => p.id)).toEqual([c.id, b.id]);
    expect(page.map((p) => p.id).sort()).toEqual([a.id, b.id, c.id, postId].sort());
    expect(new Set(page.map((p) => p.id)).size).toBe(page.length);
  });
});
