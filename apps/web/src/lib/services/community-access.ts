import { prisma } from "@/lib/prisma";
import { CommunityStatus, type Prisma } from "@/generated/prisma/client";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { fail, type ServiceFail } from "@/lib/services/result";

/**
 * Closed communities (#196) are a read-only archive: their posts, comments
 * and events stay readable, but nothing new can be added. No new posts,
 * comments, edits, votes, members, invites, events or RSVPs. Leaving, saving
 * and deleting your own content still work, and moderators can reopen it.
 */
export const COMMUNITY_CLOSED_MESSAGE = "This community is closed. You can still read it, but nothing new can be added.";

type Db = Prisma.TransactionClient | typeof prisma;

export function isClosed(status: CommunityStatus): boolean {
  return status === CommunityStatus.CLOSED;
}

export function closedFail(): ServiceFail {
  return fail("FORBIDDEN", COMMUNITY_CLOSED_MESSAGE);
}

function bannedFail(): ServiceFail {
  return fail("FORBIDDEN", "You are banned from this community.");
}

export async function isBannedFrom(userId: string, communityId: string, db: Db = prisma): Promise<boolean> {
  const ban = await db.communityRestriction.findFirst({
    where: { communityId, userId, type: "BAN", ...activeRestrictionWhere() },
    select: { id: true },
  });
  return ban !== null;
}

/**
 * Whether the user may become a member (#212): the community exists, isn't
 * a hidden profile community, is open, and the user isn't banned from it.
 * Shared by joining on the web, the API's membership PUT and accepting an
 * invite, so none of them is a way around the others.
 */
export async function joinProblem(userId: string, communityId: string, db: Db = prisma): Promise<ServiceFail | null> {
  const community = await db.community.findUnique({
    where: { id: communityId },
    select: { isUserProfile: true, status: true },
  });
  if (!community || community.isUserProfile) return fail("NOT_FOUND", "This community doesn't exist.");
  if (isClosed(community.status)) return closedFail();
  if (await isBannedFrom(userId, communityId, db)) return bannedFail();
  return null;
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
    select: { status: true, restrictions: { where: { userId, ...activeRestrictionWhere() }, select: { type: true } } },
  });
  if (!community) return null;
  if (isClosed(community.status)) return closedFail();
  if (community.restrictions.some((r) => r.type === "BAN")) return bannedFail();
  if (community.restrictions.length) return fail("FORBIDDEN", "You are muted in this community and can't post or comment.");
  return null;
}
