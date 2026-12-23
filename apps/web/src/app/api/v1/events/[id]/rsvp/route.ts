import type { RsvpResponse } from "@aresocial/shared/api";
import { EventParamsSchema, RsvpBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { setRsvp } from "@/lib/services/events";

/**
 * Sets whether you're going to an event (#163). Body: `{ going: boolean }`;
 * sets rather than toggles, so a retry is safe. `CONFLICT` once it has ended.
 */
export const PUT = withApi(
  { auth: "required", limit: "rsvp", params: EventParamsSchema, body: RsvpBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<RsvpResponse>> => {
    const result = await setRsvp(viewerId, params.id, body.going);
    if (!result.ok) return result;
    const { going, participantCount } = result.data;
    return { ...result, data: { going, participantCount } };
  }
);
