import { requireViewer } from "@/lib/viewer";
import { unreadCounts } from "@/lib/realtime/stream";
import { withUnavailable } from "@/lib/api/with-unavailable";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * Unread conversations and notifications for the web's header badges
 * (#340). The live stream sends these as they change; the browser asks here
 * every 60 s only while the stream can't connect. Cookie sign-in, which
 * `/api/v1/me/unread` (bearer tokens only) doesn't take.
 */
export const GET = withUnavailable(async () => {
  const viewer = await requireViewer("Not signed in.");
  if (viewer.refused) return Response.json({ error: viewer.refused.error }, { status: viewer.status, headers: PRIVATE });
  return Response.json(await unreadCounts(viewer.userId), { headers: PRIVATE });
});
