import type { Prisma } from "@/generated/prisma/client";

/** Restrictions that are still in force: permanent, or expiring in the future. */
export function activeRestrictionWhere() {
  return {
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  } satisfies Prisma.CommunityRestrictionWhereInput;
}
