import type { RedisOptions } from "ioredis";

/**
 * For connections that serve requests: fail instead of waiting while Redis
 * is down, so callers can use their fallback (#199, #448). The command
 * timeout covers a Redis that is connected but doesn't answer.
 */
export const FAIL_FAST_REDIS = {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  commandTimeout: 1_500,
} satisfies RedisOptions;

/**
 * Connection options from REDIS_URL. Kept apart from rate-limit.ts, which
 * opens a connection as soon as it's imported: modules that only connect
 * when used (the live event bus, #59) import this instead, so scripts such
 * as the e2e seed can still exit.
 */
export function buildRedisOptions(): RedisOptions {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    return {
      ...FAIL_FAST_REDIS,
      host: "127.0.0.1",
      port: 6379,
    };
  }

  try {
    const parsed = new URL(redisUrl);
    const dbFromPath = parsed.pathname && parsed.pathname !== "/"
      ? Number(parsed.pathname.slice(1))
      : undefined;

    return {
      ...FAIL_FAST_REDIS,
      host: parsed.hostname || "127.0.0.1",
      port: parsed.port ? Number(parsed.port) : 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      db: Number.isNaN(dbFromPath) ? undefined : dbFromPath,
      ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
    };
  } catch {
    return {
      ...FAIL_FAST_REDIS,
      host: "127.0.0.1",
      port: 6379,
    };
  }
}
