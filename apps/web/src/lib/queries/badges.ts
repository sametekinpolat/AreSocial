import { BadgeCategory, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { toBadgeDisplay, type BadgeDisplay } from "@aresocial/shared/badges";

/*
 * Loading badges with users (#138). Prisma only, so the post-card and
 * comment queries can use it without loading the badge services.
 */

export const badgeDisplaySelect = {
  id: true,
  name: true,
  description: true,
  icon: true,
  color: true,
  category: true,
  sortOrder: true,
} satisfies Prisma.BadgeSelect;

/**
 * The staff title to load with an author, in the same query (#138). Only
 * `UNIVERSITY_STAFF` badges show next to a name; a user holds at most one.
 */
export const staffBadgeSelect = {
  badges: {
    where: { badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
    take: 1,
    select: { badge: { select: badgeDisplaySelect } },
  },
} satisfies Prisma.UserSelect;

type StaffBadgeRow = { badges: { badge: Prisma.BadgeGetPayload<{ select: typeof badgeDisplaySelect }> }[] };

/** The badge to show next to a name, from a user loaded with `staffBadgeSelect`. */
export function staffBadgeOf(user: StaffBadgeRow | null | undefined): BadgeDisplay | null {
  const row = user?.badges[0]?.badge;
  return row ? toBadgeDisplay(row) : null;
}

/** Staff titles for many users in one query, for lists built from raw SQL (search). */
export async function staffBadgesFor(userIds: string[]): Promise<Map<string, BadgeDisplay>> {
  if (!userIds.length) return new Map();
  const rows = await prisma.userBadge.findMany({
    where: { userId: { in: [...new Set(userIds)] }, badge: { category: BadgeCategory.UNIVERSITY_STAFF } },
    select: { userId: true, badge: { select: badgeDisplaySelect } },
  });
  return new Map(rows.map((r) => [r.userId, toBadgeDisplay(r.badge)]));
}


/** One user's staff title, for the account drawer next to their own name (#305). */
export async function getStaffBadge(userId: string): Promise<BadgeDisplay | null> {
  return staffBadgeOf(await prisma.user.findUnique({ where: { id: userId }, select: staffBadgeSelect }));
}
