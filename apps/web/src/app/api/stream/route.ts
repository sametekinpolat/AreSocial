import { auth, previousSid } from "@/auth";
import { openStream, tooManyStreams } from "@/lib/realtime/stream";
import { sessionStillActive } from "@/lib/services/sessions";
import { withUnavailable } from "@/lib/unavailable";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * The web's live event stream (#59): new messages and unread counts, pushed
 * as they happen instead of polled. Signed in with the session cookie, which
 * `/api/v1/stream` (bearer tokens only) doesn't take.
 */
export const GET = withUnavailable(async (request: Request) => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Not signed in." }, { status: 401, headers: PRIVATE });
  if (tooManyStreams(userId)) {
    return Response.json({ error: "Too many open tabs." }, { status: 429, headers: { ...PRIVATE, "Retry-After": "60" } });
  }
  const sid = await previousSid();
  return openStream(userId, {
    signal: request.signal,
    stillSignedIn: () => sessionStillActive("web", sid, userId),
  });
});
