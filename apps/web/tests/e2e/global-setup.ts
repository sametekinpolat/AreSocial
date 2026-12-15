import { execSync } from "node:child_process";
import Redis from "ioredis";

/**
 * Runs once per Playwright run, after the web server is up (its command
 * already applied the migrations): reseeds the e2e database and clears
 * the e2e Redis database so rate limits start fresh.
 */
export default async function globalSetup() {
  execSync("pnpm exec tsx tests/e2e/seed.ts", { stdio: "inherit", env: process.env });

  const redisUrl = process.env.REDIS_URL!;
  const db = Number(new URL(redisUrl).pathname.slice(1));
  if (!Number.isInteger(db) || db === 0) throw new Error(`Refusing to flush Redis database ${db}.`);

  const redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  try {
    await redis.connect();
    await redis.flushdb();
  } catch (error) {
    if (process.env.REQUIRE_REDIS) throw error;
    console.warn("Redis unavailable; rate limits are off for this e2e run.");
  } finally {
    redis.disconnect();
  }
}
