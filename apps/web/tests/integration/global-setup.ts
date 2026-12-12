import { execSync } from "node:child_process";
import Redis from "ioredis";

/**
 * Runs once before the integration suite: brings the test database up to
 * the latest migration (Prisma creates it if missing) and clears the test
 * Redis database so rate-limit counters from earlier runs don't leak in.
 */
export default async function globalSetup() {
  const databaseUrl = process.env.DATABASE_URL!;
  const redisUrl = process.env.REDIS_URL!;

  execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });

  // Only a numbered, non-default Redis database is ever flushed.
  const db = Number(new URL(redisUrl).pathname.slice(1));
  if (!Number.isInteger(db) || db === 0) {
    throw new Error(`Refusing to flush Redis database ${db}; point TEST_REDIS_URL at a non-zero database.`);
  }

  const redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  try {
    await redis.connect();
    await redis.flushdb();
  } catch (error) {
    if (process.env.REQUIRE_REDIS) throw error;
    console.warn(`Redis unavailable at ${new URL(redisUrl).host}; rate-limit tests will be skipped.`);
  } finally {
    redis.disconnect();
  }
}
