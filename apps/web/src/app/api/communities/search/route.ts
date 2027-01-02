import type { NextRequest } from "next/server";
import { API_STATUS } from "@/lib/api/respond";
import { getRequestIp } from "@/lib/request-ip";
import { searchCommunities } from "@/lib/services/community-search";
import { withUnavailable } from "@/lib/api/with-unavailable";
import { reportError } from "@/lib/report-error";
import { isUnavailable } from "@/lib/unavailable";
import { optionalViewer } from "@/lib/viewer";

/** Results say which communities you're in, so never share a cached copy. */
const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * The Communities page's search (#421) for `?q=`; the app has it in
 * `/api/v1/communities`. A route rather than a server action, so an older
 * request can be cancelled while someone types. Guests can search.
 */
export const GET = withUnavailable(async (request: NextRequest) => {
  try {
    const session = await optionalViewer();
    const result = await searchCommunities(request.nextUrl.searchParams.get("q") ?? "", {
      viewerId: session?.user.id ?? null,
      ip: await getRequestIp(),
    });
    if (result.ok) return Response.json(result.data, { headers: PRIVATE });
    const headers = result.code === "RATE_LIMITED" ? { ...PRIVATE, "Retry-After": "60" } : PRIVATE;
    return Response.json({ error: result.error }, { status: API_STATUS[result.code], headers });
  } catch (error) {
    if (isUnavailable(error)) throw error;
    reportError("community search", error);
    return Response.json({ error: "Search isn't available right now. Please try again." }, { status: 500, headers: PRIVATE });
  }
});
