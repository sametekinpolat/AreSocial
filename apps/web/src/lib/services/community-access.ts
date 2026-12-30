import { prisma } from "@/lib/prisma";
import { CommunityStatus, RestrictionType, type Prisma } from "@/generated/prisma/client";
import { restrictionMessage } from "@aresocial/shared/restrictions";
import { liveCommunityWhere } from "@/lib/queries/community-visibility";
import { MAX_PINNED_POSTS, activePinWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { fail, type ServiceFail } from "@/lib/services/result";

/**
 * Closed communities (#196) are a read-only archive: their posts, comments
 * and events stay readable, but nothing new can be added. No new posts,
 * comments, edits, votes, members, invites, events or RSVPs. Leaving, saving
 * and deleting your own content still work, and its owner or the
 * global moderators can reopen it; only the latter after they closed it (#408).
 */
export const COMMUNITY_CLOSED_MESSAGE = "This community is closed. You can still read it, but nothing new can be added.";

type Db = Prisma.TransactionClient | typeof prisma;

export function isClosed(status: CommunityStatus): boolean {
  return status === CommunityStatus.CLOSED;
}

export function closedFail(): ServiceFail {
  return fail("FORBIDDEN", COMMUNITY_CLOSED_MESSAGE);
}

/** What the refusal says (#537). The longest one first: without an end sorts before any date. */
const restrictionSelect = {
  select: { type: true, reason: true, expiresAt: true },
  orderBy: { expiresAt: "desc" },
} satisfies Prisma.CommunityRestrictionFindManyArgs;

const activeBan = (userId: string, communityId: string, db: Db) =>
  db.communityRestriction.findFirst({
    where: { communityId, userId, type: RestrictionType.BAN, ...activeRestrictionWhere() },
    ...restrictionSelect,
  });

export async function isBannedFrom(userId: string, communityId: string, db: Db = prisma): Promise<boolean> {
  return (await activeBan(userId, communityId, db)) !== null;
}

/** For people who could be given a community or a role in it (#401): not banned there. */
export const notBannedFrom = (communityId: string) =>
  ({ receivedRestrictions: { none: { communityId, type: "BAN", ...activeRestrictionWhere() } } }) satisfies Prisma.UserWhereInput;

/**
 * Why a ban stops the user from taking part without writing (#401): votes,
 * RSVPs and sending invites. A mute doesn't stop these. Taking something
 * back (removing a vote, cancelling an RSVP) never asks this.
 */
export async function banProblem(userId: string, communityId: string, db: Db = prisma): Promise<ServiceFail | null> {
  const ban = await activeBan(userId, communityId, db);
  return ban && fail("FORBIDDEN", restrictionMessage(ban));
}

/**
 * Everything that gives a person a place in a community (joining, a
 * moderator role, ownership) and everything that bans them takes this lock
 * and checks again inside it, so the two can't cross (#401). Held until the
 * transaction ends.
 */
export async function lockMembership(tx: Prisma.TransactionClient, userId: string, communityId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`membership:${userId}:${communityId}`}))`;
}

/**
 * Everything that pins a post takes this lock and counts the pins inside it,
 * so two at once can't go over MAX_PINNED_POSTS (#474). Held until the
 * transaction ends. Don't take it together with lockMembership or lockContent.
 */
export async function lockPins(tx: Prisma.TransactionClient, communityId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`pins:${communityId}`}))`;
}

/** Whether the community can have one more pinned post. Call it after lockPins. */
export async function canPinMore(tx: Prisma.TransactionClient, communityId: string): Promise<boolean> {
  return (await tx.post.count({ where: { communityId, ...visiblePostWhere, ...activePinWhere() } })) < MAX_PINNED_POSTS;
}

/**
 * Ends a banned person's part in the community (#401): the membership, the
 * moderator role and RSVPs to events that haven't ended. Returns what was
 * removed, for the mod log. The member count follows by trigger.
 */
export async function endMembership(tx: Prisma.TransactionClient, userId: string, communityId: string) {
  const key = { userId_communityId: { userId, communityId } };
  const upcoming = { userId, event: { communityId, endTime: { gt: new Date() } } };
  const [member, moderator, rsvps] = [
    await tx.communityMember.findUnique({ where: key, select: { joinedAt: true } }),
    await tx.communityModerator.findUnique({
      where: key,
      select: { canManagePosts: true, canRestrictUsers: true, canManageSettings: true, assignedAt: true },
    }),
    await tx.eventParticipant.findMany({ where: upcoming, select: { eventId: true } }),
  ];
  const cancelledEventIds = rsvps.map((r) => r.eventId);
  await tx.eventParticipant.deleteMany({ where: { userId, eventId: { in: cancelledEventIds } } });
  await tx.communityModerator.deleteMany({ where: { userId, communityId } });
  await tx.communityMember.deleteMany({ where: { userId, communityId } });
  return {
    joinedAt: member?.joinedAt.toISOString() ?? null,
    removedModerator: moderator && { ...moderator, assignedAt: moderator.assignedAt.toISOString() },
    cancelledEventIds,
  };
}

/**
 * Whether the user may become a member (#212): the community exists, isn't
 * deleted (#399) or a hidden profile community, is open, and the user isn't banned from it.
 * Shared by joining on the web, the API's membership PUT and accepting an
 * invite, so none of them is a way around the others.
 */
export async function joinProblem(userId: string, communityId: string, db: Db = prisma): Promise<ServiceFail | null> {
  const community = await db.community.findUnique({
    where: { id: communityId, ...liveCommunityWhere },
    select: { isUserProfile: true, status: true },
  });
  if (!community || community.isUserProfile) return fail("NOT_FOUND", "This community doesn't exist.");
  if (isClosed(community.status)) return closedFail();
  return banProblem(userId, communityId, db);
}

/**
 * Why the user may not write in the community (#400), or `null` when they
 * may (or it's missing: callers check that). Everything that adds or changes
 * content asks this: new posts, comments and events, and edits. Deleting
 * your own content doesn't. A ban wins over a mute when both are active.
 */
export async function writeProblem(userId: string, communityId: string, db: Db = prisma): Promise<ServiceFail | null> {
  const community = await db.community.findUnique({
    where: { id: communityId },
    select: { status: true, deletedAt: true, restrictions: { where: { userId, ...activeRestrictionWhere() }, ...restrictionSelect } },
  });
  if (!community) return null;
  if (community.deletedAt) return fail("NOT_FOUND", "This community doesn't exist.");
  if (isClosed(community.status)) return closedFail();
  const restriction = community.restrictions.find((r) => r.type === RestrictionType.BAN) ?? community.restrictions[0];
  return restriction ? fail("FORBIDDEN", restrictionMessage(restriction)) : null;
}
