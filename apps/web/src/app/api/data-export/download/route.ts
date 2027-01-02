import { requireViewer } from "@/lib/viewer";
import { getDataExportDownloadUrl } from "@/lib/services/data-export";
import { withUnavailable } from "@/lib/api/with-unavailable";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * Downloads the signed-in user's newest ready data export (#157): a redirect
 * to a short-lived signed link, made fresh on every click. A route rather
 * than a server action, so a plain link (or the mobile app) can use it.
 * Works while the account waits for deletion (#469).
 */
export const GET = withUnavailable(async () => {
  const viewer = await requireViewer("Please log in.", { allowPendingDeletion: true });
  if (viewer.refused) return Response.json({ error: viewer.refused.error }, { status: viewer.status, headers: PRIVATE });

  const result = await getDataExportDownloadUrl(viewer.userId);
  if (!result.ok) {
    const status = result.code === "NOT_FOUND" ? 404 : 500;
    return Response.json({ error: result.error }, { status, headers: PRIVATE });
  }
  return new Response(null, { status: 303, headers: { ...PRIVATE, Location: result.data.url } });
});
