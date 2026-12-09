/**
 * Where the integration tests point. They wipe every table before each
 * test, so they must never reach a real database:
 *
 * - TEST_DATABASE_URL wins when set (CI sets it).
 * - Otherwise DATABASE_URL from .env is reused with the database name
 *   swapped for `arel_test`, so local runs share the dev server's
 *   credentials but never its data.
 * - Either way the database name must contain "test", or nothing runs.
 *
 * Redis works the same way: TEST_REDIS_URL, else REDIS_URL on logical
 * database 15, so rate-limit counters never mix with the dev server's.
 */
export const TEST_DB_NAME = "arel_test";
export const TEST_REDIS_DB = 15;

export function resolveTestEnv(env: Record<string, string | undefined>) {
  const databaseUrl = env.TEST_DATABASE_URL || swapDatabase(env.DATABASE_URL);
  const dbName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
  if (!/test/i.test(dbName)) {
    throw new Error(
      `Refusing to run integration tests against database "${dbName}": its name must contain "test".`
    );
  }

  const redisUrl = env.TEST_REDIS_URL || withRedisDb(env.REDIS_URL || "redis://127.0.0.1:6379", TEST_REDIS_DB);
  return { databaseUrl, redisUrl, dbName };
}

function swapDatabase(url: string | undefined) {
  if (!url) {
    throw new Error("Set TEST_DATABASE_URL (or DATABASE_URL in .env) to run integration tests.");
  }
  const parsed = new URL(url);
  parsed.pathname = `/${TEST_DB_NAME}`;
  return parsed.toString();
}

function withRedisDb(url: string, db: number) {
  const parsed = new URL(url);
  parsed.pathname = `/${db}`;
  return parsed.toString();
}
