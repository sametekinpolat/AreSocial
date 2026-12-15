import { prisma } from "@/lib/prisma";
import { mediaQueue } from "@/lib/media/queue";
import { buildInfo } from "@/lib/build-info";

export const dynamic = "force-dynamic";

/** Gives up on a dependency after this long, so a monitor isn't left hanging. */
const TIMEOUT_MS = 3_000;

function withTimeout<T>(work: Promise<T>): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timed out")), TIMEOUT_MS)),
  ]);
}

async function check(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await withTimeout(work());
    return true;
  } catch (error) {
    console.error("health check failed", error);
    return false;
  }
}

/**
 * Liveness for deploys and uptime monitors (#249): 200 when the database and
 * Redis answer, 503 otherwise. Public, and says nothing more than which
 * build is running (the repository is public anyway).
 */
export async function GET() {
  const [database, redis] = await Promise.all([
    check(() => prisma.$queryRaw`SELECT 1`),
    // Any queue read is a round trip to Redis.
    check(() => mediaQueue().getJobCounts("waiting")),
  ]);
  const healthy = database && redis;
  return Response.json(
    { healthy, checks: { database, redis }, ...buildInfo() },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
