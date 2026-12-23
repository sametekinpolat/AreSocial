import { Prisma } from "@/generated/prisma/client";

// How a deleted community (#399) shows to everyone. Deleting only sets
// `deletedAt`: its posts, comments, events, reports and mod log keep their
// rows, and reads use these helpers, so a restored community comes back
// exactly as it was. Only global moderators still reach it, through the
// moderation tools.

/** Communities that aren't deleted. */
export const liveCommunityWhere = { deletedAt: null } satisfies Prisma.CommunityWhereInput;

/** Real communities people can find: not deleted, and not a user's hidden profile community. */
export const realCommunity = { isUserProfile: false, ...liveCommunityWhere } satisfies Prisma.CommunityWhereInput;
