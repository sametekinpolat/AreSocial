import { poolUse } from "@/lib/database-pool";
import { prisma } from "@/lib/prisma";
import { withMediaQueue } from "@/lib/media/queue";
import { buildInfo } from "@/lib/build-info";
import { withTimeout } from "@/lib/with-timeout";

export const dynamic = "force-dynamic";

/** Gives up on a dependency after this long, so a monitor isn't left hanging. */
const TIMEOUT_MS = 3_000;

async function check(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await withTimeout(work(), TIMEOUT_MS);
    return true;
  } catch (error) {
    console.error("health check failed", error);
    return false;
  }
}

/**
 * Liveness for deploys and uptime monitors (#249): 200 when the database and
 * Redis answer, 503 otherwise. Public, and says nothing more than which
 * build is running (the repository is public anyway). It uses the same
 * connections as every request, so a full pool counts as unhealthy; the log
 * tells that apart from a database that is down (#388).
 */
export async function GET() {
  const [database, redis] = await Promise.all([
    check(() => prisma.$queryRaw`SELECT 1`),
    // Any queue read is a round trip to Redis.
    check(() => withMediaQueue((queue) => queue.getJobCounts("waiting"))),
  ]);
  const pool = poolUse();
  if (!database || pool.waiting > 0) console.warn("[health] database connections:", pool);
  const healthy = database && redis;
  return Response.json(
    { healthy, checks: { database, redis }, ...buildInfo() },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
