import type { JoinedCommunity } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getUserCommunities } from "@/lib/services/communities";

/** The communities you've joined, most recently joined first (#180): the composer's picker, like the web's. */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<JoinedCommunity[]>> =>
  apiOk(await getUserCommunities(viewerId, undefined, { postable: true }))
);
