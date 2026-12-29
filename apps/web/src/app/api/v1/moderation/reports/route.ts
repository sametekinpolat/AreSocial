import type { PlatformReportsResponse } from "@aresocial/shared/api";
import { ModerationReportsQuerySchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getPlatformReports } from "@/lib/services/reports";

/** Site-wide reports of one status, a page at a time (#464), with the queue's counts. Global moderators only. */
export const GET = withApi(
  { auth: "required", query: ModerationReportsQuerySchema },
  async ({ viewerId, query }): Promise<ApiResult<PlatformReportsResponse>> => {
    const result = await getPlatformReports(viewerId, query);
    if (!result.ok) return result;
    return apiOk({
      ...result.data,
      items: result.data.items.map(({ message, ...r }) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        message: message && {
          id: message.id,
          createdAt: message.createdAt.toISOString(),
          deletedAt: message.deletedAt?.toISOString() ?? null,
          removedAt: message.removedAt?.toISOString() ?? null,
        },
      })),
    });
  }
);
