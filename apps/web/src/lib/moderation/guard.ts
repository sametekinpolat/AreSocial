import { ModActionType, Prisma } from "@/generated/prisma/client";
import { getModerationContext, type ModerationContext } from "@/lib/moderation/permissions";
import { fail, type ServiceFail } from "@/lib/services/result";

/** Most moderation writes report back which community page changed. */
export type InCommunity = { communityName: string };

type Permission = "hasAnyAccess" | "canManagePosts" | "canRestrictUsers" | "canManageSettings" | "canGovernCommunity";

/**
 * Loads the moderator's permissions and checks one of them. Returns the
 * context (with the community's name) or a FORBIDDEN failure carrying
 * `deniedMessage`.
 */
export async function requirePermission(
  userId: string,
  communityId: string,
  permission: Permission,
  deniedMessage = "Unauthorized."
): Promise<(ModerationContext & InCommunity) | ServiceFail> {
  const ctx = await getModerationContext(userId, communityId);
  if (!ctx[permission] || ctx.communityName === null) return fail("FORBIDDEN", deniedMessage);
  return { ...ctx, communityName: ctx.communityName };
}

export const isFail = (x: object): x is ServiceFail => "ok" in x;

/** Audit log entry, written in the same transaction as the change it records. */
export async function writeModLog(
  tx: Prisma.TransactionClient,
  data: {
    communityId: string;
    moderatorId: string;
    action: ModActionType;
    targetUserId?: string;
    targetPostId?: string;
    targetCommentId?: string;
    details?: Record<string, unknown>;
  }
) {
  return tx.modLog.create({
    data: {
      communityId: data.communityId,
      moderatorId: data.moderatorId,
      action: data.action,
      targetUserId: data.targetUserId ?? null,
      targetPostId: data.targetPostId ?? null,
      targetCommentId: data.targetCommentId ?? null,
      details: data.details ? (data.details as Prisma.InputJsonValue) : Prisma.DbNull,
    },
  });
}
