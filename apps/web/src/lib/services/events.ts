import { prisma } from "@/lib/prisma";
import { NotificationType, PostStatus } from "@/generated/prisma/client";
import { CreateEventSchema } from "@aresocial/shared/validations/events";
import { NO_USER } from "@/lib/queries/post-card";
import { assertCommunityOpen, closedFail, isClosed } from "@/lib/services/community-access";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

/** Next events that haven't ended, soonest first, with the viewer's RSVP. */
export async function getUpcomingEvents(communityId: string, viewerId: string | null) {
  const events = await prisma.event.findMany({
    where: { communityId, endTime: { gt: new Date() } },
    orderBy: { startTime: "asc" },
    include: {
      _count: { select: { participants: true } },
      participants: { where: { userId: viewerId || NO_USER }, select: { userId: true } },
    },
    take: 5,
  });

  return events.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    startTime: e.startTime.toISOString(),
    endTime: e.endTime.toISOString(),
    postId: e.postId,
    participantCount: e._count.participants,
    isParticipating: e.participants.length > 0,
  }));
}

function announcementBody(description: string | undefined, start: Date, end: Date) {
  const format = (d: Date) => d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const parts: string[] = [];
  if (description) parts.push(description, "");
  parts.push(`**Start:** ${format(start)}`, `**End:** ${format(end)}`);
  return parts.join("\n");
}

/**
 * Creates the event, a pinned announcement post (with the author's
 * self-vote) and a notification for every other member.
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
  const closed = await assertCommunityOpen(communityId);
  if (closed) return closed;

  const start = new Date(validated.data.startTime);
  const end = new Date(validated.data.endTime);

  return guard("createEvent", "Something went wrong while creating the event.", async () => {
    const event = await prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          title: `[Event] ${title}`,
          body: announcementBody(description, start, end),
          status: PostStatus.PUBLISHED,
          communityId,
          userId,
          isPinned: true,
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

      const members = await tx.communityMember.findMany({
        where: { communityId, userId: { not: userId } },
        select: { userId: true },
      });
      if (members.length > 0) {
        await tx.notification.createMany({
          data: members.map((m) => ({
            userId: m.userId,
            actorId: userId,
            type: NotificationType.COMMUNITY_EVENT,
            postId: post.id,
          })),
        });
      }

      return { id: created.id, postId: post.id };
    });

    return ok("Event created and announcement post published.", { eventId: event.id, postId: event.postId, communityName });
  });
}

/** RSVPs to an event, or cancels an existing RSVP. */
export async function toggleRsvp(
  userId: string,
  eventId: string
): Promise<ServiceResult<{ going: boolean; post: { id: string; title: string } | null }>> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { endTime: true, community: { select: { status: true } }, post: { select: { id: true, title: true } } },
  });
  if (!event) return fail("NOT_FOUND", "Event not found.");
  if (isClosed(event.community.status)) return closedFail();
  if (new Date() > event.endTime) return fail("CONFLICT", "This event has already ended.");

  const key = { eventId_userId: { eventId, userId } };
  const existing = await prisma.eventParticipant.findUnique({ where: key });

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
    where: { id: eventId },
    select: { endTime: true, community: { select: { status: true } } },
  });
  if (!event) return fail("NOT_FOUND", "This event doesn't exist.");
  if (isClosed(event.community.status)) return closedFail();
  if (new Date() > event.endTime) return fail("CONFLICT", "This event has already ended.");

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
