import { SessionParamsSchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { endSession } from "@/lib/services/sessions";

/** Signs one browser or phone out at once (#266). 404 if it isn't one of yours or already ended. */
export const DELETE = withApi(
  { auth: "required", limit: "session", params: SessionParamsSchema, okStatus: 204 },
  async ({ viewerId, params }) => endSession(viewerId, params.kind, params.id)
);
