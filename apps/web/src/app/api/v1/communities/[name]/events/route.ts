import type { CreateEventResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommunityIdByName } from "@/lib/services/communities";
import { createEvent } from "@/lib/services/events";

/**
 * Schedules an event (#163). Body: `title`, optional `description`,
 * `startTime` and `endTime` as ISO strings (`CreateEventSchema`), optional
 * `clientKey` (#369, like `POST /posts`). Only
 * moderators who can manage posts. Publishes a pinned announcement post and
 * notifies the members, like the web.
 */
export const POST = withApi(
  { auth: "required", limit: "event", params: CommunityParamsSchema, body: JsonObjectSchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<CreateEventResponse>> => {
    const community = await getCommunityIdByName(params.name);
    if (!community) return apiFail("NOT_FOUND", "This community doesn't exist.");
    const result = await createEvent(viewerId, {
      communityId: community.id,
      communityName: community.name,
      title: body.title,
      description: body.description || undefined,
      startTime: body.startTime,
      endTime: body.endTime,
      clientKey: body.clientKey,
    });
    return result.ok ? apiOk({ eventId: result.data.eventId, postId: result.data.postId, draftChanged: result.data.draftChanged }) : result;
  }
);
