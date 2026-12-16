import type { OriginAction, Prisma } from "@/generated/prisma/client";
import { currentOrigin } from "@/lib/origin";
import { prisma } from "@/lib/prisma";

/**
 * Records where an action came from (#267), inside the action's own
 * transaction: if the row can't be written (or no origin is set), the
 * action fails with it. See ContentOrigin in schema.prisma.
 */
export async function recordOrigin(
  db: Prisma.TransactionClient | typeof prisma,
  action: OriginAction,
  targetId: string,
  userId: string
): Promise<void> {
  await db.contentOrigin.create({ data: { action, targetId, userId, ...currentOrigin() } });
}

/** The same row as a query for an array `$transaction([...])`. Throws at once when no origin is set. */
export function originRow(action: OriginAction, targetId: string, userId: string) {
  return prisma.contentOrigin.create({ data: { action, targetId, userId, ...currentOrigin() } });
}
