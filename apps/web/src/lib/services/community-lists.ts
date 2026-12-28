import type { Prisma } from "@/generated/prisma/client";

/** A community's rules and flairs, which its moderators put in order (#381). */

/** The order everyone sees them in. Two with the same position stay in the order they were added. */
export const displayOrder = [{ displayOrder: "asc" }, { createdAt: "asc" }] satisfies Prisma.CommunityRuleOrderByWithRelationInput[] &
  Prisma.PostFlairOrderByWithRelationInput[];

/**
 * Adding to one of these lists and saving a new order take this lock, so two
 * new ones can't get the same position and an order can't miss one that is
 * being added. Its own lock rather than the community's row, which joining
 * and posting also need. Held until the transaction ends.
 */
export async function lockCommunityLists(tx: Prisma.TransactionClient, communityId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`community-lists:${communityId}`}))`;
}

/** Whether `sent` holds every current id exactly once. If not, it was made from an outdated list. */
export function isFullOrder(current: { id: string }[], sent: string[]): boolean {
  const ids = new Set(sent);
  return sent.length === current.length && ids.size === sent.length && current.every(({ id }) => ids.has(id));
}
