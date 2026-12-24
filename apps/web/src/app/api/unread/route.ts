import { auth } from "@/auth";
import { unreadCounts } from "@/lib/realtime/stream";
import { withUnavailable } from "@/lib/unavailable";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * Unread conversations and notifications for the web's header badges
 * (#340). The live stream sends these as they change; the browser asks here
 * every 60 s only while the stream can't connect. Cookie sign-in, which
 * `/api/v1/me/unread` (bearer tokens only) doesn't take.
 */
export const GET = withUnavailable(async () => {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in." }, { status: 401, headers: PRIVATE });
  return Response.json(await unreadCounts(session.user.id), { headers: PRIVATE });
});
