import type { NextRequest } from "next/server";
import { getRequestIp } from "@/lib/request-ip";
import type { ServiceErrorCode } from "@/lib/services/result";
import { searchSuggestions } from "@/lib/services/search";
import { withUnavailable } from "@/lib/api/with-unavailable";
import { reportError } from "@/lib/report-error";
import { isUnavailable } from "@/lib/unavailable";
import { optionalViewer } from "@/lib/viewer";
import { SuggestParamsSchema } from "@aresocial/shared/validations/search";

/** Results depend on who is asking (blocks, memberships), so never share a cached copy. */
const PRIVATE = { "Cache-Control": "private, no-store" };

const STATUS: Record<ServiceErrorCode, number> = {
  INVALID: 400,
  FORBIDDEN: 403,
  HIDDEN_BY_USER: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  UNAVAILABLE: 503,
};

/**
 * Quick search for the header field (#125): the best few communities,
 * people and posts for `?q=`, with posts scoped by `?community=`. A route
 * rather than a server action, so the mobile app can call it too.
 * Signed-out visitors can search; visibility rules live in the service.
 */
export const GET = withUnavailable(async (request: NextRequest) => {
  // Repeated keys arrive as arrays, so the schema can take the first one like the search page does.
  const { searchParams } = request.nextUrl;
  const raw = Object.fromEntries([...new Set(searchParams.keys())].map((key) => [key, searchParams.getAll(key)]));
  const params = SuggestParamsSchema.parse(raw);

  try {
    const session = await optionalViewer();
    const result = await searchSuggestions(params, {
      viewerId: session?.user.id ?? null,
      ip: await getRequestIp(),
    });
    if (!result.ok) {
      const headers = result.code === "RATE_LIMITED" ? { ...PRIVATE, "Retry-After": "60" } : PRIVATE;
      return Response.json({ error: result.error }, { status: STATUS[result.code], headers });
    }
    return Response.json(result.data, { headers: PRIVATE });
  } catch (error) {
    if (isUnavailable(error)) throw error;
    reportError("search suggestions", error);
    return Response.json({ error: "Search isn't available right now. Please try again." }, { status: 500, headers: PRIVATE });
  }
});
