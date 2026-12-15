import type { MembershipResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, MembershipBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommunityId, setMembership } from "@/lib/services/communities";

/**
 * Joins or leaves a community (#163). Body: `{ member: boolean }`; sets
 * rather than toggles, so a retry is safe. The owner can't leave (`CONFLICT`).
 */
export const PUT = withApi(
  { auth: "required", limit: "membership", params: CommunityParamsSchema, body: MembershipBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MembershipResponse>> => {
    const communityId = await getCommunityId(params.name);
    if (!communityId) return apiFail("NOT_FOUND", "This community doesn't exist.");
    return setMembership(viewerId, communityId, body.member);
  }
);
