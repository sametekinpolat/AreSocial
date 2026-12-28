import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { NotificationType, Prisma } from "@/generated/prisma/client";
import type { DraftChanged } from "@aresocial/shared/client-key";
import { CreateEventSchema, EventFieldsSchema } from "@aresocial/shared/validations/events";
import { MAX_PINNED_POSTS, NO_USER, activePinWhere, participantCounts, visiblePostWhere } from "@/lib/queries/post-card";
import { fromPlainText, toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { enqueueEventNotifications } from "@/lib/media/queue";
import { banProblem, closedFail, isClosed, writeProblem } from "@/lib/services/community-access";
import { insertPost } from "@/lib/services/insert-post";
import { createOnce, keyInUse, removedSince } from "@/lib/services/client-key";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

/**
 * An event is available exactly while its announcement is (#411): however the
 * post goes, the event leaves every list, takes no RSVPs and notifies nobody.
 * Nothing is deleted, so it is back when the post is.
 */
const visibleEventWhere = { post: { is: visiblePostWhere } } satisfies Prisma.EventWhereInput;

/** Next events that haven't ended, soonest first, with the viewer's RSVP. */
export async function getUpcomingEvents(communityId: string, viewerId: string | null) {
  const events = await prisma.event.findMany({
    where: { communityId, endTime: { gt: new Date() }, ...visibleEventWhere },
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
 * self-vote and activity record, see insertPost). The post is pinned while the event is upcoming, unless the
 * community already has MAX_PINNED_POSTS pins (#202). Members are notified
 * in the background, in batches (#204), so a big community doesn't hold
 * the request or the transaction.
 *
 * With a `clientKey` (one per draft, kept on the announcement post), sending
 * it again answers with the event it created before (#369).
 */
export async function createEvent(userId: string, input: CreateEventInput): Promise<ServiceResult<CreatedEvent>> {
  // Without the checks on the times: a saved event may have started since.
  const fields = EventFieldsSchema.safeParse(input);
  return createOnce(
    fields.data?.clientKey,
    (key) => findSavedEvent(userId, key, fields.data!),
    () => saveEvent(userId, input)
  );
}

type CreateEventInput = {
  communityId: unknown;
  communityName: unknown;
  title: unknown;
  description: unknown;
  startTime: unknown;
  endTime: unknown;
  clientKey?: unknown;
};
type CreatedEvent = { eventId: string; postId: string; communityName: string } & DraftChanged;
const EVENT_CREATED = "Event created and announcement post published.";

/** The event an earlier try with this key saved (#369), and whether the draft changed since. */
async function findSavedEvent(
  userId: string,
  clientKey: string,
  draft: ReturnType<typeof EventFieldsSchema.parse>
): Promise<ServiceResult<CreatedEvent> | null> {
  const post = await prisma.post.findUnique({
    where: { userId_clientKey: { userId, clientKey } },
    select: { id: true, communityId: true, community: { select: { name: true } }, event: true },
  });
  if (!post) return null;
  const { event } = post;
  if (!event || post.communityId !== draft.communityId) return keyInUse();
  if (!(await prisma.post.count({ where: { id: post.id, ...visiblePostWhere } }))) return removedSince("event");
  // The first try may have stopped before this. Members who were notified already are skipped.
  await queueEventNotifications(event.id);

  const same =
    event.title === draft.title &&
    (event.description ?? "") === (draft.description ?? "") &&
    event.startTime.getTime() === new Date(draft.startTime).getTime() &&
    event.endTime.getTime() === new Date(draft.endTime).getTime();
  return ok(EVENT_CREATED, {
    eventId: event.id,
    postId: post.id,
    communityName: post.community.name,
    ...(same ? {} : { draftChanged: true as const }),
  });
}

async function saveEvent(userId: string, input: CreateEventInput): Promise<ServiceResult<CreatedEvent>> {
  const validated = CreateEventSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Event could not be created.");
  const { communityId, communityName, title, description, clientKey } = validated.data;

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
      const post = await insertPost(tx, userId, {
        title: `[Event] ${title}`,
        ...announcementBody(description),
        communityId,
        isPinned: pins < MAX_PINNED_POSTS,
        clientKey,
      });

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

    return ok(EVENT_CREATED, { eventId: event.id, postId: event.postId, communityName });
  });
}

/**
 * Sets whether the user is going, for the web and the API (#163, #370).
 * Sending the same value twice changes nothing. Ended events can't change
 * either way. `post` is the announcement, whose page the web refreshes.
 */
export async function setRsvp(
  userId: string,
  eventId: string,
  going: boolean
): Promise<ServiceResult<{ going: boolean; participantCount: number; post: { id: string; title: string } | null }>> {
  const event = await prisma.event.findUnique({
    where: { id: eventId, ...visibleEventWhere },
    select: { endTime: true, communityId: true, community: { select: { status: true } }, post: { select: { id: true, title: true } } },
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
    return ok(going ? "You're going!" : "RSVP removed.", { going, participantCount, post: event.post });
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
async function queueEventNotifications(eventId: string, { again = false } = {}) {
  try {
    await (again ? enqueueEventNotifications(eventId, { again }) : enqueueEventNotifications(eventId));
  } catch (error) {
    console.error("event notifications: queue unavailable, notifying inline", error);
    await notifyEventMembers(eventId).catch((e) => console.error("event notifications failed", e));
  }
}

/** After an announcement is restored (#411): members its removal kept from being notified are, unless the event has ended. */
export async function resumeEventNotifications(postId: string) {
  const event = await prisma.event.findFirst({ where: { postId, endTime: { gt: new Date() } }, select: { id: true } });
  if (event) await queueEventNotifications(event.id, { again: true });
}

/**
 * Notifies every member of the event's community except its creator, in
 * batches of EVENT_NOTIFY_BATCH by member id. Safe to run again (a retried
 * job, or a restored announcement): members who already have this
 * notification are skipped, also by two runs at once. Stops when the
 * announcement is taken down (#411).
 */
export async function notifyEventMembers(
  eventId: string,
  { batchSize = EVENT_NOTIFY_BATCH }: { batchSize?: number } = {}
): Promise<{ notified: number }> {
  const event = await prisma.event.findUnique({
    where: { id: eventId, ...visibleEventWhere },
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
    const todo = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`event-notify:${eventId}`}))`;
      if (!(await tx.event.count({ where: { id: eventId, ...visibleEventWhere } }))) return null;
      const done = await tx.notification.findMany({
        where: { postId, type: NotificationType.COMMUNITY_EVENT, userId: { in: ids } },
        select: { userId: true },
      });
      const skip = new Set(done.map((n) => n.userId));
      const left = ids.filter((id) => !skip.has(id));
      await tx.notification.createMany({
        data: left.map((id) => ({ userId: id, actorId: creatorId, type: NotificationType.COMMUNITY_EVENT, postId })),
      });
      return left;
    });
    if (!todo) break;
    notified += todo.length;
    if (todo.length) await signalUnread(todo);
    after = ids[ids.length - 1];
    if (batch.length < batchSize) break;
  }
  return { notified };
}
