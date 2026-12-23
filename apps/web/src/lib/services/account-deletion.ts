import bcrypt from "bcryptjs";
import { CommunityStatus, ModActionType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendAccountDeletionCancelledEmail, sendAccountDeletionRequestedEmail } from "@/lib/mail";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import { isBannedFrom, lockMembership, notBannedFrom } from "@/lib/services/community-access";
import { endSessionsArgs } from "@/lib/services/sessions";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { ACCOUNT_DELETION, DeletionRequestSchema } from "@aresocial/shared/validations/account-deletion";
import { realCommunity } from "@/lib/queries/community-visibility";

/**
 * Deleting your account (#144), first part: the request, the grace period
 * and cancelling.
 *
 * Requesting sets `deletionScheduledAt` (now + 30 days) and
 * `deletionRemovesContent`, hands owned communities to someone else, steps
 * down from the global moderator role, and signs every session out. The
 * content itself is never changed by the request: reads take the account's
 * state into account, so cancelling restores everything exactly. Ownership
 * and the global moderator role are not given back on cancel.
 *
 * While deletion is pending, signing in only reaches the "Your account will
 * be deleted" screen (the web's proxy and the API's bearer check enforce it).
 * The final deletion after the grace period is a daily worker job.
 */

const DAY_MS = 86_400_000;

/** Who gets an owned community: a moderator, a member, or no one (it closes). */
export type CommunityHandOver = {
  id: string;
  name: string;
  /** Null when the user is the only member: the community is closed instead. */
  newOwner: { id: string; username: string | null } | null;
  via: "moderator" | "member" | "closed";
};

export type DeletionPlan = {
  username: string | null;
  /** Accounts without one confirm with a fresh OAuth sign-in instead. */
  hasPassword: boolean;
  communities: CommunityHandOver[];
  isGlobalModerator: boolean;
  /** The last global moderator can't leave until someone else holds the role. */
  isLastGlobalModerator: boolean;
  /** Set when a deletion is already pending. */
  scheduledAt: string | null;
};

export type DeletionStatus = { scheduledAt: string; removesContent: boolean } | null;

/** Other people who could take over: not the leaving user, not leaving themselves, and not banned there (#401). */
const candidates = (userId: string, communityId: string) => ({
  communityId,
  userId: { not: userId },
  user: { deletionScheduledAt: null, ...notBannedFrom(communityId) },
});

async function handOverFor(userId: string, community: { id: string; name: string }): Promise<CommunityHandOver> {
  const moderator = await prisma.communityModerator.findFirst({
    where: candidates(userId, community.id),
    orderBy: [{ assignedAt: "asc" }, { userId: "asc" }],
    select: { user: { select: { id: true, username: true } } },
  });
  if (moderator) return { ...community, newOwner: moderator.user, via: "moderator" };

  const member = await prisma.communityMember.findFirst({
    where: candidates(userId, community.id),
    orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
    select: { user: { select: { id: true, username: true } } },
  });
  if (member) return { ...community, newOwner: member.user, via: "member" };
  return { ...community, newOwner: null, via: "closed" };
}

/** What deleting the account would do, for the confirmation page. */
export async function getDeletionPlan(userId: string): Promise<ServiceResult<DeletionPlan>> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, passwordHash: true, deletionScheduledAt: true, globalMod: { select: { userId: true } } },
  });
  if (!user) return fail("NOT_FOUND", "Account not found.");

  const owned = await prisma.community.findMany({
    where: { ownerId: userId, ...realCommunity },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const communities = await Promise.all(owned.map((c) => handOverFor(userId, c)));
  const isGlobalModerator = user.globalMod !== null;
  const otherGlobalMods = isGlobalModerator ? await prisma.globalModerator.count({ where: { userId: { not: userId } } }) : 0;

  return ok("", {
    username: user.username,
    hasPassword: user.passwordHash !== null,
    communities,
    isGlobalModerator,
    isLastGlobalModerator: isGlobalModerator && otherGlobalMods === 0,
    scheduledAt: user.deletionScheduledAt?.toISOString() ?? null,
  });
}

/** Whether the account is waiting for deletion, and when it happens. */
export async function getDeletionStatus(userId: string): Promise<DeletionStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { deletionScheduledAt: true, deletionRemovesContent: true },
  });
  if (!user?.deletionScheduledAt) return null;
  return { scheduledAt: user.deletionScheduledAt.toISOString(), removesContent: user.deletionRemovesContent };
}

export type DeletionConfirmation = {
  /**
   * When this session last signed in with a linked provider (ms). Accounts
   * without a password must have done so within `reauthMinutes`.
   */
  reauthenticatedAt?: number | null;
  now?: number;
};

/**
 * Requests deletion. The user confirms with their username and password, or,
 * without a password, a recent OAuth sign-in.
 */
export async function requestAccountDeletion(
  userId: string,
  input: unknown,
  confirmation: DeletionConfirmation = {}
): Promise<ServiceResult<{ scheduledAt: string }>> {
  const parsed = DeletionRequestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Type your username to confirm.");
  const { confirmUsername, password, removeContent } = parsed.data;
  const now = confirmation.now ?? Date.now();

  const plan = await getDeletionPlan(userId);
  if (!plan.ok) return plan;
  if (plan.data.scheduledAt) return fail("CONFLICT", "Your account is already scheduled for deletion.");

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true, email: true } });
  if (!plan.data.username || confirmUsername.toLowerCase() !== plan.data.username.toLowerCase()) {
    return fail("INVALID", "That isn't your username.");
  }

  if (user.passwordHash) {
    if (!password) return fail("INVALID", "Enter your password.");
    const { success: allowed } = await checkRateLimit(loginRateLimit, `account-deletion:${userId}`);
    if (!allowed) return fail("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.");
    if (!(await bcrypt.compare(password, user.passwordHash))) return fail("INVALID", "Your password is incorrect.");
  } else {
    const at = confirmation.reauthenticatedAt;
    if (!at || now - at > ACCOUNT_DELETION.reauthMinutes * 60_000) {
      return fail("FORBIDDEN", "Sign in again with your linked account to confirm, then try within 10 minutes.");
    }
  }

  if (plan.data.isLastGlobalModerator) {
    return fail("FORBIDDEN", "You're the last global moderator. Make someone else a global moderator before deleting your account.");
  }

  const scheduledAt = new Date(now + ACCOUNT_DELETION.graceDays * DAY_MS);
  const reason = { reason: "account_deletion" } as Prisma.InputJsonValue;

  return guard("requestAccountDeletion", "Couldn't schedule the deletion. Please try again.", async () => {
    await prisma.$transaction(async (tx) => {
      for (const community of plan.data.communities) {
        if (community.newOwner) {
          const full = { canManageSettings: true, canManagePosts: true, canRestrictUsers: true };
          // Banned since the plan was made: stop, and the next try picks someone else (#401).
          await lockMembership(tx, community.newOwner.id, community.id);
          if (await isBannedFrom(community.newOwner.id, community.id, tx)) throw new Error("The new owner was just banned.");
          await tx.community.update({ where: { id: community.id }, data: { ownerId: community.newOwner.id } });
          await tx.communityModerator.upsert({
            where: { userId_communityId: { userId: community.newOwner.id, communityId: community.id } },
            update: full,
            create: { userId: community.newOwner.id, communityId: community.id, ...full },
          });
          await tx.modLog.create({
            data: {
              communityId: community.id,
              moderatorId: userId,
              action: ModActionType.TRANSFER_COMMUNITY_OWNERSHIP,
              targetUserId: community.newOwner.id,
              details: reason,
            },
          });
        } else {
          await tx.community.update({ where: { id: community.id }, data: { status: CommunityStatus.CLOSED } });
          await tx.modLog.create({
            data: { communityId: community.id, moderatorId: userId, action: ModActionType.CLOSE_COMMUNITY, details: reason },
          });
        }
      }
      if (plan.data.isGlobalModerator) {
        await tx.globalModerator.delete({ where: { userId } });
        await tx.modLog.create({
          data: { communityId: null, moderatorId: userId, action: ModActionType.GLOBAL_MODERATOR_STEP_DOWN, details: reason },
        });
      }
      await tx.user.update({
        where: { id: userId },
        data: { deletionScheduledAt: scheduledAt, deletionRemovesContent: removeContent, ...RAISE_SESSION_VERSION },
      });
      await tx.mobileSession.updateMany(endSessionsArgs(userId, "ACCOUNT_DELETION"));
      await tx.webSession.updateMany(endSessionsArgs(userId, "ACCOUNT_DELETION"));
    });
    if (user.email) await sendAccountDeletionRequestedEmail(user.email, scheduledAt);
    return ok(`Your account will be deleted on ${scheduledAt.toDateString()}.`, { scheduledAt: scheduledAt.toISOString() });
  });
}

/** Cancels a pending deletion: the account and its content are back as before. */
export async function cancelAccountDeletion(userId: string): Promise<ServiceResult> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { deletionScheduledAt: true, email: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (!user.deletionScheduledAt) return ok("Your account isn't scheduled for deletion.");

  return guard("cancelAccountDeletion", "Couldn't cancel the deletion. Please try again.", async () => {
    // Only a still-pending request is cleared, so a cancel racing the final
    // deletion job can't bring a half-deleted account back.
    const { count } = await prisma.user.updateMany({
      where: { id: userId, deletionScheduledAt: { not: null }, deletedAt: null },
      data: { deletionScheduledAt: null, deletionRemovesContent: false },
    });
    if (count > 0 && user.email) await sendAccountDeletionCancelledEmail(user.email);
    return ok("Deletion cancelled. Welcome back!");
  });
}
