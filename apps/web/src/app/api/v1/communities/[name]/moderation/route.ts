import type { ModerationPanelResponse, ModerationRestriction } from "@aresocial/shared/api";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getModerationContext } from "@/lib/moderation/permissions";
import { waitingReportCounts } from "@/lib/services/report-alerts";
import { getModerationPanel, getPanelReports } from "@/lib/services/moderation";

/**
 * A community's moderation queue (#270), the web's moderation panel: reports,
 * posts, comments, active bans and mutes, and the mod log, with what the
 * viewer may do. Moderators, the owner and global moderators only. Lists the
 * viewer can't act on come empty.
 */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<ModerationPanelResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    const ctx = await getModerationContext(viewerId, community.id);
    if (!ctx.hasAnyAccess) return apiFail("FORBIDDEN", "You don't moderate this community.");

    const [panel, reports, waiting] = await Promise.all([
      getModerationPanel(community.id),
      getPanelReports(community.id, viewerId),
      waitingReportCounts(viewerId, [community.id]),
    ]);
    return apiOk({
      community: { id: community.id, name: community.name, ownerId: community.ownerId, isClosed: community.status === "CLOSED", closedByPlatform: community.closedByPlatform },
      permissions: {
        isGlobalModerator: ctx.isGlobalModerator,
        isCommunityOwner: ctx.isCommunityOwner,
        isCommunityModerator: ctx.isCommunityModerator,
        canManagePosts: ctx.canManagePosts,
        canRestrictUsers: ctx.canRestrictUsers,
        canManageSettings: ctx.canManageSettings,
        canGovernCommunity: ctx.canGovernCommunity,
      },
      pendingReports: waiting.get(community.id) ?? 0,
      reports: reports.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
      posts: ctx.canManagePosts ? panel.posts.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })) : [],
      comments: ctx.canManagePosts ? panel.comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })) : [],
      restrictions: ctx.canRestrictUsers
        ? panel.restrictions.map((r) => ({
            ...r,
            type: r.type as ModerationRestriction["type"],
            expiresAt: r.expiresAt?.toISOString() ?? null,
            createdAt: r.createdAt.toISOString(),
          }))
        : [],
      modLog: panel.modLogs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
    });
  }
);
