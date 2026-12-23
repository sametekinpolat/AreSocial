import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { NotificationType, PostStatus, Prisma } from "@/generated/prisma/client";
import { CreateEventSchema } from "@aresocial/shared/validations/events";
import { MAX_PINNED_POSTS, NO_USER, activePinWhere, participantCounts, visiblePostWhere } from "@/lib/queries/post-card";
import { fromPlainText, toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { enqueueEventNotifications } from "@/lib/media/queue";
import { banProblem, closedFail, isClosed, writeProblem } from "@/lib/services/community-access";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { liveCommunityWhere } from "@/lib/queries/community-visibility";

/** Next events that haven't ended, soonest first, with the viewer's RSVP. */
export async function getUpcomingEvents(communityId: string, viewerId: string | null) {
  const events = await prisma.event.findMany({
    where: { communityId, endTime: { gt: new Date() } },
    orderBy: { startTime: "asc" },
    include: {
      participants: { where: { userId: viewerId || NO_USER }, select: { userId: true } },
    },
    take: 5,
  });
  const participants = await participantCounts(events.map((e) => e.id));

  return events.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    startTime: e.startTime.toISOString(),
    endTime: e.endTime.toISOString(),
    postId: e.postId,
    participantCount: participants.get(e.id) ?? 0,
    isParticipating: e.participants.length > 0,
  }));
}

/**
 * The announcement post's body (#203): only the description, as a rich-text
 * document like any other post. The start and end times are not written into
 * it: clients show them from `post.event` in Istanbul time (#360), and they
 * stay right if the event changes.
 */
function announcementBody(description: string | undefined) {
  const content = description?.trim() ? fromPlainText(description) : null;
  return { content: content ? (content as Prisma.InputJsonValue) : Prisma.DbNull, body: content ? toPlainText(content) : null };
}

/**
 * Creates the event and its announcement post (with the author's
 * self-vote). The post is pinned while the event is upcoming, unless the
 * community already has MAX_PINNED_POSTS pins (#202). Members are notified
 * in the background, in batches (#204), so a big community doesn't hold
 * the request or the transaction.
 */
export async function createEvent(
  userId: string,
  input: {
    communityId: unknown;
    communityName: unknown;
    title: unknown;
    description: unknown;
    startTime: unknown;
    endTime: unknown;
  }
): Promise<ServiceResult<{ eventId: string; postId: string; communityName: string }>> {
  const validated = CreateEventSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Event could not be created.");
  const { communityId, communityName, title, description } = validated.data;

  const mod = await prisma.communityModerator.findUnique({
    where: { userId_communityId: { userId, communityId } },
    select: { canManagePosts: true },
  });
  if (!mod?.canManagePosts) {
    return fail("FORBIDDEN", "Unauthorized: you must be a moderator with post management permission.");
  }
  // An event publishes a post, so a ban or mute stops it too (#400).
  const denied = await writeProblem(userId, communityId);
  if (denied) return denied;

  const start = new Date(validated.data.startTime);
  const end = new Date(validated.data.endTime);

  return guard("createEvent", "Something went wrong while creating the event.", async () => {
    const pins = await prisma.post.count({ where: { communityId, ...visiblePostWhere, ...activePinWhere() } });
    const event = await prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          title: `[Event] ${title}`,
          ...announcementBody(description),
          status: PostStatus.PUBLISHED,
          communityId,
          userId,
          isPinned: pins < MAX_PINNED_POSTS,
          upvotes: 1,
        },
        select: { id: true },
      });

      await tx.postVote.create({ data: { userId, postId: post.id, voteValue: 1 } });

      const created = await tx.event.create({
        data: {
          communityId,
          creatorId: userId,
          postId: post.id,
          title,
          description,
          startTime: start,
          endTime: end,
        },
        select: { id: true },
      });

      return { id: created.id, postId: post.id };
    });
    await queueEventNotifications(event.id);

    return ok("Event created and announcement post published.", { eventId: event.id, postId: event.postId, communityName });
  });
}

/** RSVPs to an event, or cancels an existing RSVP. */
export async function toggleRsvp(
  userId: string,
  eventId: string
): Promise<ServiceResult<{ going: boolean; post: { id: string; title: string } | null }>> {
  const event = await prisma.event.findUnique({
    where: { id: eventId, community: liveCommunityWhere },
    select: { endTime: true, communityId: true, community: { select: { status: true } }, post: { select: { id: true, title: true } } },
  });
  if (!event) return fail("NOT_FOUND", "Event not found.");
  if (isClosed(event.community.status)) return closedFail();
  if (new Date() > event.endTime) return fail("CONFLICT", "This event has already ended.");

  const key = { eventId_userId: { eventId, userId } };
  const existing = await prisma.eventParticipant.findUnique({ where: key });
  // Cancelling still works while banned (#401).
  const denied = existing ? null : await banProblem(userId, event.communityId);
  if (denied) return denied;

  return guard("toggleRsvp", "Something went wrong.", async () => {
    if (existing) {
      await prisma.eventParticipant.delete({ where: key });
    } else {
      await prisma.eventParticipant.create({ data: { eventId, userId } });
    }
    return ok(existing ? "RSVP removed." : "You're going!", { going: !existing, post: event.post });
  });
}

/**
 * Sets whether the user is going, for the API (#163). Unlike `toggleRsvp`
 * a retry can't undo it. Ended events can't change either way.
 */
export async function setRsvp(
  userId: string,
  eventId: string,
  going: boolean
): Promise<ServiceResult<{ going: boolean; participantCount: number }>> {
  const event = await prisma.event.findUnique({
    where: { id: eventId, community: liveCommunityWhere },
    select: { endTime: true, communityId: true, community: { select: { status: true } } },
  });
  if (!event) return fail("NOT_FOUND", "This event doesn't exist.");
  if (isClosed(event.community.status)) return closedFail();
  if (new Date() > event.endTime) return fail("CONFLICT", "This event has already ended.");
  // Cancelling still works while banned (#401).
  const denied = going ? await banProblem(userId, event.communityId) : null;
  if (denied) return denied;

  return guard("setRsvp", "Something went wrong.", async () => {
    const key = { eventId_userId: { eventId, userId } };
    if (going) {
      await prisma.eventParticipant.upsert({ where: key, update: {}, create: { eventId, userId } });
    } else {
      await prisma.eventParticipant.deleteMany({ where: { eventId, userId } });
    }
    const participantCount = await prisma.eventParticipant.count({ where: { eventId } });
    return ok(going ? "You're going!" : "RSVP removed.", { going, participantCount });
  });
}

// ─── Notifications (#204) ────────────────────────────────────────────────────

/** Members notified per insert. */
export const EVENT_NOTIFY_BATCH = 1_000;

/**
 * Hands the "new event" fan-out to the worker. If the queue can't be
 * reached (Redis down, local dev without it), it runs here instead: still
 * batched and outside the transaction, so it only costs this request time.
 */
async function queueEventNotifications(eventId: string) {
  try {
    await enqueueEventNotifications(eventId);
  } catch (error) {
    console.error("event notifications: queue unavailable, notifying inline", error);
    await notifyEventMembers(eventId).catch((e) => console.error("event notifications failed", e));
  }
}

/**
 * Notifies every member of the event's community except its creator, in
 * batches of EVENT_NOTIFY_BATCH by member id. Safe to run again (a retried
 * job): members who already have this notification are skipped.
 */
export async function notifyEventMembers(
  eventId: string,
  { batchSize = EVENT_NOTIFY_BATCH }: { batchSize?: number } = {}
): Promise<{ notified: number }> {
  const event = await prisma.event.findUnique({
    where: { id: eventId, community: liveCommunityWhere },
    select: { communityId: true, creatorId: true, postId: true },
  });
  if (!event?.postId) return { notified: 0 };
  const { communityId, creatorId, postId } = event;

  let notified = 0;
  let after: string | null = null;
  for (;;) {
    const batch: { userId: string }[] = await prisma.communityMember.findMany({
      where: { communityId, userId: after ? { gt: after, not: creatorId } : { not: creatorId } },
      orderBy: { userId: "asc" },
      take: batchSize,
      select: { userId: true },
    });
    if (batch.length === 0) break;
    const ids = batch.map((m) => m.userId);
    const done = new Set(
      (
        await prisma.notification.findMany({
          where: { postId, type: NotificationType.COMMUNITY_EVENT, userId: { in: ids } },
          select: { userId: true },
        })
      ).map((n) => n.userId)
    );
    const todo = ids.filter((id) => !done.has(id));
    if (todo.length) {
      const { count } = await prisma.notification.createMany({
        data: todo.map((id) => ({ userId: id, actorId: creatorId, type: NotificationType.COMMUNITY_EVENT, postId })),
      });
      notified += count;
      await signalUnread(todo);
    }
    after = ids[ids.length - 1];
    if (batch.length < batchSize) break;
  }
  return { notified };
}
