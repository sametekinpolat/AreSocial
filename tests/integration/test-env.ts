/**
 * Where the integration and e2e tests point. They wipe the database, so
 * they must never reach a real one:
 *
 * - An explicit URL wins when set (CI sets one): TEST_DATABASE_URL for the
 *   integration suite, E2E_DATABASE_URL for Playwright.
 * - Otherwise DATABASE_URL from .env is reused with the database name
 *   swapped (`arel_test` / `arel_e2e`), so local runs share the dev
 *   server's credentials but never its data.
 * - Either way the database name must contain "test" or "e2e", or nothing runs.
 *
 * Redis works the same way: an explicit URL, else REDIS_URL on a
 * dedicated logical database, so counters never mix with the dev server's.
 */
export type TestTarget = { dbName: string; redisDb: number; databaseVar: string; redisVar: string };

export const INTEGRATION: TestTarget = {
  dbName: "arel_test",
  redisDb: 15,
  databaseVar: "TEST_DATABASE_URL",
  redisVar: "TEST_REDIS_URL",
};

export const E2E: TestTarget = {
  dbName: "arel_e2e",
  redisDb: 14,
  databaseVar: "E2E_DATABASE_URL",
  redisVar: "E2E_REDIS_URL",
};

export function resolveTestEnv(env: Record<string, string | undefined>, target: TestTarget = INTEGRATION) {
  const databaseUrl = env[target.databaseVar] || swapDatabase(env.DATABASE_URL, target.dbName);
  const dbName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
  if (!/test|e2e/i.test(dbName)) {
    throw new Error(
      `Refusing to run tests against database "${dbName}": its name must contain "test" or "e2e".`
    );
  }

  const redisUrl = env[target.redisVar] || withRedisDb(env.REDIS_URL || "redis://127.0.0.1:6379", target.redisDb);
  return { databaseUrl, redisUrl, dbName };
}

function swapDatabase(url: string | undefined, dbName: string) {
  if (!url) {
    throw new Error("Set DATABASE_URL in .env (or an explicit test database URL) to run these tests.");
  }
  const parsed = new URL(url);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

function withRedisDb(url: string, db: number) {
  const parsed = new URL(url);
  parsed.pathname = `/${db}`;
  return parsed.toString();
}
