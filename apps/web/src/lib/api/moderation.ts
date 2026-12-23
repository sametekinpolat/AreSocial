import type { MessageResponse } from "@aresocial/shared/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { getModeratedCommunity } from "@/lib/services/moderation";
import type { ServiceResult } from "@/lib/services/result";

/**
 * The community behind `/api/v1/communities/{name}/moderation/…` (#270), or
 * a 404. Each moderation service checks the viewer's permissions itself,
 * the same as for the web's server actions.
 */
export async function findModeratedCommunity(name: string) {
  const community = await getModeratedCommunity(name);
  return community ?? apiFail("NOT_FOUND", "This community doesn't exist.");
}

/** A moderation write's answer: the service's message, or its failure. */
export const asMessage = (result: ServiceResult<unknown>): ApiResult<MessageResponse> =>
  result.ok ? apiOk({ message: result.message }) : result;
