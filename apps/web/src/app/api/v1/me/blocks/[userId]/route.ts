import type { BlockResponse } from "@aresocial/shared/api";
import { BlockBodySchema, BlockParamsSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { blockUser, unblockUser } from "@/lib/services/blocks";

/**
 * Blocks or unblocks a user (#89, #163). Body: `{ blocked: boolean }`; sets
 * rather than toggles, so the app can safely retry. Shares the web's block
 * rate limit. The other user is never told.
 */
export const PUT = withApi(
  { auth: "required", limit: "block", params: BlockParamsSchema, body: BlockBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<BlockResponse>> => {
    const input = { userId: params.userId };
    const result = body.blocked ? await blockUser(viewerId, input) : await unblockUser(viewerId, input);
    return result.ok ? apiOk({ blocked: body.blocked, message: result.message }) : result;
  }
);
