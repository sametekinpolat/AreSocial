import { hasHealthToken } from "@/lib/health-token";
import { getJobHealth } from "@/lib/job-health";

export const dynamic = "force-dynamic";

/**
 * Do the worker's repeating jobs succeed? (#453) For an uptime monitor: 200
 * when they do, 503 with the late ones otherwise. The same token as
 * /api/health/media, and 404 without it.
 */
export async function GET(request: Request) {
  if (!hasHealthToken(request)) return new Response("Not found", { status: 404 });
  try {
    const health = await getJobHealth();
    return Response.json(health, { status: health.healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("job health check failed", error);
    return Response.json({ healthy: false, problems: ["Redis couldn't be reached."] }, { status: 503 });
  }
}
