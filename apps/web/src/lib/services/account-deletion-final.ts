import { endSessionsArgs } from "@/lib/services/sessions";
import { MediaPurpose, PostStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmailLater } from "@/lib/email-queue";
import { signalUnread } from "@/lib/realtime/bus";
import { requestMediaRelocation, restrictMedia } from "@/lib/media/access";
import { deleteObjects } from "@/lib/media/storage";
import { cancelPendingLinks } from "@/lib/services/account-tokens";
import { handOverOwnedCommunities } from "@/lib/services/community-handover";
import { proofIdentifier } from "@/lib/services/signup-proof";

/**
 * Deleting your account (#144), last part: the daily worker job that runs
 * once the 30-day grace period is over.
 *
 * The User row is emptied, not deleted: posts, comments, votes, reports,
 * restrictions and mod logs point at it, and deleting it would cascade into
 * other people's threads and karma. What identified the person (name,
 * username, email, images, password, sign-in methods, staff title and the
 * staff address behind it) goes; the id, karma and content stay. A
 * DeletedAccount row keeps the old username, email addresses and name for
 * investigations until the evidence retention period ends, and holds the
 * username and the university address so no one can take them.
 *
 * A new table that points at a user needs a decision here: clear it or keep
 * it. The "every link to a user" test in account-deletion-final.test.ts fails
 * until there is one (#413).
 *
 * `deletionScheduledAt` stays set, so reads keep showing the content the way
 * they did during the grace period (see lib/queries/account-visibility.ts).
 */

/**
 * Accounts finished per run, at most; the next run takes the rest. Failed ones
 * don't count, or they would keep the oldest places and block the others (#398).
 */
const BATCH = 100;

export type FinalDeletionRun = {
  deleted: number;
  failed: number;
  /** The first failure, for the error report (#453). */
  error?: unknown;
};

/** The worker's "account-deletion" job: every account past its grace period. */
export async function finalizeDueAccountDeletions(now = new Date()): Promise<FinalDeletionRun> {
  const failed: string[] = [];
  let deleted = 0;
  let firstError: unknown;
  while (deleted < BATCH) {
    const due = await prisma.user.findMany({
      where: { deletionScheduledAt: { lte: now }, deletedAt: null, id: { notIn: failed } },
      orderBy: { deletionScheduledAt: "asc" },
      take: BATCH - deleted,
      select: { id: true },
    });
    if (!due.length) break;
    // One account at a time, each in its own transaction: one failure doesn't
    // hold back the others, and it's retried on the next run.
    for (const { id } of due) {
      try {
        if (await finalizeAccountDeletion(id, now)) deleted++;
      } catch (error) {
        failed.push(id);
        firstError ??= error;
        console.error(`Final deletion of account ${id} failed`, error);
      }
    }
  }
  return { deleted, failed: failed.length, error: firstError };
}

/**
 * Finishes one account's deletion. `false` when there's nothing to do: not
 * due yet, cancelled, or already done, so running it twice is safe.
 */
export async function finalizeAccountDeletion(userId: string, now = new Date()): Promise<boolean> {
  const due = { id: userId, deletionScheduledAt: { lte: now }, deletedAt: null };
  const before = await prisma.user.findFirst({
    where: due,
    select: { email: true, dataExports: { where: { objectKey: { not: null } }, select: { objectKey: true } } },
  });
  if (!before) return false;

  // Files first: if this fails, nothing else has changed and the next run retries.
  await deleteObjects(
    "VAULT",
    before.dataExports.flatMap((d) => (d.objectKey ? [d.objectKey] : []))
  );

  const done = await prisma.$transaction(async (tx) => {
    // Locks the row, so a cancel or a second worker waits for this one.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User"
      WHERE id = ${userId}::uuid AND "deletionScheduledAt" <= ${now} AND "deletedAt" IS NULL
      FOR UPDATE`;
    if (!locked.length) return null;
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { username: true, email: true, universityEmail: true, name: true, deletionRemovesContent: true },
    });

    // "Also remove my posts and comments": the same as the author deleting
    // them, messages included. Nothing is erased; photos go to the evidence
    // vault. Kept messages stay with the other person under "Deleted account".
    let restricted = 0;
    if (user.deletionRemovesContent) {
      await tx.post.updateMany({
        where: { userId, isDeleted: false },
        data: { isDeleted: true, status: PostStatus.REMOVED },
      });
      await tx.comment.updateMany({ where: { userId, isDeleted: false }, data: { isDeleted: true } });
      // What moderators had already removed can't be restored any more either (#454).
      const forgotten = { where: { userId, removalLevel: { not: null } }, data: { removalLevel: null, removedAt: null, removedById: null } };
      await tx.post.updateMany(forgotten);
      await tx.comment.updateMany(forgotten);
      // Their direct messages (#59) show as "Message deleted", like a message they deleted.
      await tx.message.updateMany({ where: { senderId: userId, deletedAt: null }, data: { deletedAt: new Date() } });
      restricted = await restrictMedia(tx, { OR: [{ post: { userId } }, { comment: { userId } }] }, "ADMINS");
    }

    await tx.deletedAccount.upsert({
      where: { id: userId },
      // The university address can't open a new account while this row is
      // kept (#274), like the username.
      create: {
        id: userId,
        username: user.username,
        email: user.email,
        universityEmail: user.universityEmail,
        name: user.name,
        reservesUsername: true,
      },
      update: {
        username: user.username,
        email: user.email,
        universityEmail: user.universityEmail,
        name: user.name,
        reservesUsername: true,
      },
    });

    // Everything that was only about the person.
    await tx.account.deleteMany({ where: { userId } });
    await tx.session.deleteMany({ where: { userId } });
    // Session records stay until the legal retention period ends (#266);
    // they were ended when the deletion was requested, this only makes sure.
    await tx.mobileSession.updateMany(endSessionsArgs(userId, "ACCOUNT_DELETION"));
    await tx.webSession.updateMany(endSessionsArgs(userId, "ACCOUNT_DELETION"));
    // The phones' push addresses hang on those records, but nothing needs them any more (#413).
    await tx.pushToken.deleteMany({ where: { mobileSession: { userId } } });
    // Email verification and sign-up proof links, then every link that could change the account.
    if (user.email) {
      await tx.verificationToken.deleteMany({ where: { identifier: { in: [user.email, proofIdentifier(user.email)] } } });
    }
    await cancelPendingLinks(tx, userId);
    await tx.userPreference.deleteMany({ where: { userId } });
    // Two-factor authentication (#348): secrets, codes, challenges, remembered devices and email codes.
    await tx.twoFactorMethod.deleteMany({ where: { userId } });
    await tx.recoveryCode.deleteMany({ where: { userId } });
    await tx.twoFactorChallenge.deleteMany({ where: { userId } });
    await tx.trustedDevice.deleteMany({ where: { userId } });
    await tx.verificationToken.deleteMany({ where: { identifier: `2fa:${userId}` } });
    // Sign-up choices (#308): only about the person, and in their data export until now.
    await tx.preferenceChange.deleteMany({ where: { userId } });
    await tx.policyAcceptance.deleteMany({ where: { userId } });
    // Badges and staff titles, with the staff address that verified one (#413).
    // A revoked address stays blocked: that is RevokedStaffEmail.
    await tx.userBadge.deleteMany({ where: { userId } });
    // Normally done at the request; this catches a community they still own (#409).
    const newOwners = await handOverOwnedCommunities(tx, userId);
    await tx.communityModerator.deleteMany({ where: { userId } });
    await tx.communityMember.deleteMany({ where: { userId } });
    await tx.communityInvite.deleteMany({ where: { OR: [{ inviterId: userId }, { inviteeId: userId }] } });
    await tx.savedPost.deleteMany({ where: { userId } });
    await tx.savedComment.deleteMany({ where: { userId } });
    await tx.userBlock.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.eventParticipant.deleteMany({ where: { userId } });
    await tx.dataExport.deleteMany({ where: { userId } });
    // Avatar and banner: the Media delete trigger queues their files.
    await tx.media.deleteMany({ where: { userId, purpose: { in: [MediaPurpose.AVATAR, MediaPurpose.BANNER] } } });

    // The searchText trigger clears the search entry with the name.
    await tx.user.update({
      where: { id: userId },
      data: {
        name: null,
        username: null,
        email: null,
        emailVerified: null,
        universityEmail: null,
        universityEmailVerifiedAt: null,
        image: null,
        bannerImageUrl: null,
        passwordHash: null,
        mustSetPassword: false,
        mustChooseUsername: false,
        twoFactorEnabledAt: null,
        twoFactorResetAt: null,
        twoFactorResetCancelHash: null,
        deletedAt: now,
      },
    });
    return { restricted, newOwners, hadUniversityAddress: user.universityEmail !== null };
  });
  if (!done) return false;

  requestMediaRelocation(done.restricted);
  await signalUnread(done.newOwners);
  // To the old address, which is gone from the account now.
  if (before.email) await sendEmailLater("account-deleted", { to: before.email, hadUniversityAddress: done.hadUniversityAddress });
  return true;
}
