import { previousSid } from "@/auth";
import { openStream, tooManyStreams } from "@/lib/realtime/stream";
import { sessionStillActive } from "@/lib/services/sessions";
import { withUnavailable } from "@/lib/api/with-unavailable";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * The web's live event stream (#59): new messages and unread counts, pushed
 * as they happen instead of polled. Signed in with the session cookie, which
 * `/api/v1/stream` (bearer tokens only) doesn't take.
 */
export const GET = withUnavailable(async (request: Request) => {
  const viewer = await requireViewer("Not signed in.");
  if (viewer.refused) return Response.json({ error: viewer.refused.error }, { status: viewer.status, headers: PRIVATE });
  const { userId } = viewer;
  if (tooManyStreams(userId)) {
    return Response.json({ error: "Too many open tabs." }, { status: 429, headers: { ...PRIVATE, "Retry-After": "60" } });
  }
  const sid = await previousSid();
  return openStream(userId, {
    signal: request.signal,
    stillSignedIn: () => sessionStillActive("web", sid, userId),
  });
});
