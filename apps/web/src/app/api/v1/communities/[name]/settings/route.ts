import type { CommunitySettingsResponse } from "@aresocial/shared/api";
import { canReopenCommunity } from "@aresocial/shared/communities";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getModerationContext } from "@/lib/moderation/permissions";
import { getCommunityRules } from "@/lib/services/communities";
import { getManagedFlairs } from "@/lib/services/flairs";
import { prisma } from "@/lib/prisma";

/**
 * A community's settings (#271), the web's Rules and Team & community tabs:
 * its rules, its post flairs (#320), its moderator team with their permissions, and what the viewer
 * may change. Moderators, the owner and global moderators only.
 */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<CommunitySettingsResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    const ctx = await getModerationContext(viewerId, community.id);
    if (!ctx.hasAnyAccess) return apiFail("FORBIDDEN", "You don't moderate this community.");

    const [rules, flairs, flairSetting, moderators] = await Promise.all([
      getCommunityRules(community.id),
      getManagedFlairs(community.id),
      prisma.community.findUniqueOrThrow({ where: { id: community.id }, select: { flairRequired: true } }),
      ctx.canGovernCommunity
        ? prisma.communityModerator.findMany({
            where: { communityId: community.id },
            orderBy: { assignedAt: "asc" },
            select: {
              userId: true,
              canManagePosts: true,
              canRestrictUsers: true,
              canManageSettings: true,
              user: { select: { username: true, image: true, deletionScheduledAt: true } },
            },
          })
        : [],
    ]);

    return apiOk({
      community: {
        id: community.id,
        name: community.name,
        ownerId: community.ownerId,
        isClosed: community.status === "CLOSED",
        closedByPlatform: community.closedByPlatform,
        platformCloseReason: community.platformCloseReason,
      },
      permissions: {
        isGlobalModerator: ctx.isGlobalModerator,
        isCommunityOwner: ctx.isCommunityOwner,
        canManageSettings: ctx.canManageSettings,
        canGovernCommunity: ctx.canGovernCommunity,
        canReopen: ctx.canGovernCommunity && canReopenCommunity(community, ctx),
      },
      rules,
      flairs,
      flairRequired: flairSetting.flairRequired,
      moderators: moderators.map(({ user, ...m }) => {
        // The owner always has every permission, whatever their row says.
        const isOwner = m.userId === community.ownerId;
        const all = isOwner ? { canManagePosts: true, canRestrictUsers: true, canManageSettings: true } : {};
        return { ...m, ...all, username: user.username, image: user.image, isOwner, isLeaving: user.deletionScheduledAt !== null };
      }),
    });
  }
);
