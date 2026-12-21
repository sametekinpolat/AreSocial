import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { openStream, tooManyStreams } from "@/lib/realtime/stream";
import { sessionStillActive } from "@/lib/services/sessions";

export const dynamic = "force-dynamic";

/**
 * `GET /api/v1/stream` (#59): the app's live event stream while it's in the
 * foreground (server-sent events; see `lib/realtime/stream.ts`). The access
 * token is checked when it opens, and the session every few minutes after.
 * The stream ends after 30 minutes, so the app reconnects with a fresh token.
 */
export const GET = withApi({ auth: "required" }, async ({ request, viewer }): Promise<ApiResult<Response>> => {
  const { userId, sessionId } = viewer;
  if (tooManyStreams(userId)) return apiFail("RATE_LIMITED", "Too many open connections. Please try again in a minute.");
  return apiOk(
    openStream(userId, {
      signal: request.signal,
      stillSignedIn: () => sessionStillActive("mobile", sessionId, userId),
    })
  );
});
