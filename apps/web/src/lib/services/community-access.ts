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

/** FORBIDDEN when the community is closed; `null` when open (or missing: callers check that). */
export async function assertCommunityOpen(communityId: string, db: Db = prisma): Promise<ServiceFail | null> {
  const community = await db.community.findUnique({ where: { id: communityId }, select: { status: true } });
  return community && isClosed(community.status) ? closedFail() : null;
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
  if (await isBannedFrom(userId, communityId, db)) return fail("FORBIDDEN", "You are banned from this community.");
  return null;
}
