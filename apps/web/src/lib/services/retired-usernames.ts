import { prisma } from "@/lib/prisma";

/**
 * Usernames of deleted accounts (#144) can't be taken again while their
 * DeletedAccount row exists (the evidence retention period). Case-insensitive,
 * like usernames themselves (#140). Callers answer exactly as for a username
 * that's in use, so nobody learns it belonged to a deleted account.
 */
export async function isUsernameRetired(username: string): Promise<boolean> {
  const row = await prisma.deletedAccount.findFirst({
    where: { reservesUsername: true, username: { equals: username, mode: "insensitive" } },
    select: { id: true },
  });
  return row !== null;
}
