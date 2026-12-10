import { timingSafeEqual } from "node:crypto";
import { getMediaHealth } from "@/lib/media/health";
import { isMediaConfigured } from "@/lib/media/config";

export const dynamic = "force-dynamic";

/** Constant-time compare, so the token can't be guessed byte by byte. */
function sameToken(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Media pipeline health for an uptime monitor (#102): 200 when healthy,
 * 503 with the problems otherwise. Needs `Authorization: Bearer
 * <MEDIA_HEALTH_TOKEN>`; without that variable set it doesn't exist (404).
 */
export async function GET(request: Request) {
  const token = process.env.MEDIA_HEALTH_TOKEN?.trim();
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || !sameToken(given, token)) return new Response("Not found", { status: 404 });
  if (!isMediaConfigured()) return Response.json({ healthy: false, problems: ["Media storage isn't configured."] }, { status: 503 });

  try {
    const health = await getMediaHealth();
    return Response.json(health, { status: health.healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("media health check failed", error);
    return Response.json({ healthy: false, problems: ["Redis or the database couldn't be reached."] }, { status: 503 });
  }
}
