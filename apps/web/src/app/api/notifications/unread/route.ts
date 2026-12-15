import { auth } from "@/auth";
import { countUnreadNotifications } from "@/lib/services/notifications";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * The unread count for the web's notification badge (#62), polled by
 * `useUnreadNotifications` so it updates without a page reload. The web
 * signs in with a cookie, which `/api/v1/me/notifications/unread` (bearer
 * tokens only) doesn't take.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in." }, { status: 401, headers: PRIVATE });
  return Response.json({ unread: await countUnreadNotifications(session.user.id) }, { headers: PRIVATE });
}
