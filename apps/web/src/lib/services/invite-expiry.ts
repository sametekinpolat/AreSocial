import { InviteStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const DAY = 86_400_000;

/** Days an unanswered community invite stays open (#459). */
export const INVITE_EXPIRY_DAYS = 30;

/** How long notifications are kept: NOTIFICATION_RETENTION_DAYS, 90 by default. */
export function notificationRetentionDays(): number {
  const days = Number(process.env.NOTIFICATION_RETENTION_DAYS);
  return Number.isFinite(days) && days > 0 ? days : 90;
}

/**
 * Pending invites from before this time have expired. Never later than their
 * notification is deleted: without it, the person can't answer.
 */
export function inviteExpiryCutoff(now = new Date()): Date {
  return new Date(now.getTime() - Math.min(INVITE_EXPIRY_DAYS, notificationRetentionDays()) * DAY);
}

/** The status to act on and show: a pending invite expires on time, also before the daily job closes it. */
export function currentInviteStatus(invite: { status: InviteStatus; createdAt: Date }): InviteStatus {
  return invite.status === InviteStatus.PENDING && invite.createdAt < inviteExpiryCutoff() ? InviteStatus.EXPIRED : invite.status;
}

/**
 * Closes pending invites that have expired. One hidden by a block between its
 * sender and the invitee doesn't count as refused: they couldn't see it. Runs
 * daily in the media worker.
 */
export async function expireOldInvites(now = new Date()): Promise<number> {
  return prisma.$executeRaw(Prisma.sql`
    UPDATE "CommunityInvite" AS i
    SET "status" = 'EXPIRED',
        "updatedAt" = ${now},
        "countsAsRefused" = i."countsAsRefused" AND NOT EXISTS (
          SELECT 1 FROM "UserBlock" b
          WHERE (b."blockerId" = i."inviterId" AND b."blockedId" = i."inviteeId")
             OR (b."blockerId" = i."inviteeId" AND b."blockedId" = i."inviterId"))
    WHERE i."status" = 'PENDING' AND i."createdAt" < ${inviteExpiryCutoff(now)}`);
}
