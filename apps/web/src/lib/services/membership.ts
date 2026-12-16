import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * University-only membership (#274). An account proves one university
 * address once (`User.universityEmail`); one address, one account.
 */

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Opening the sign-up link proves the university address too: at sign-up
 * the contact address and the university address are the same.
 */
export async function markSignUpProven(db: Db, userId: string, now: Date): Promise<void> {
  await db.user.updateMany({
    where: { id: userId, universityEmail: { not: null }, universityEmailVerifiedAt: null },
    data: { universityEmailVerifiedAt: now },
  });
}

/**
 * Whether `email` already belongs to a membership: another account's
 * university address (proven or not, except an unverified sign-up's, which
 * gives way), or one kept by a final account deletion. Callers never say
 * which, so the answer names no account.
 */
export async function universityAddressHeld(email: string, exceptUserId?: string): Promise<boolean> {
  const [user, deleted] = await Promise.all([
    prisma.user.findFirst({
      where: {
        universityEmail: { equals: email, mode: "insensitive" },
        ...(exceptUserId ? { NOT: { id: exceptUserId } } : {}),
        // An unverified sign-up's address is handed to the next sign-up (#213).
        OR: [{ emailVerified: { not: null } }, { universityEmailVerifiedAt: { not: null } }, { deletedAt: { not: null } }],
      },
      select: { id: true },
    }),
    prisma.deletedAccount.findFirst({
      where: { universityEmail: { equals: email, mode: "insensitive" }, reservesUsername: true },
      select: { id: true },
    }),
  ]);
  return Boolean(user || deleted);
}
