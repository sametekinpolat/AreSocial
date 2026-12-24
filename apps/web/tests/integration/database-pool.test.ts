import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as healthRoute } from "@/app/api/health/route";
import { PrismaClient } from "@/generated/prisma/client";
import { BACKGROUND_LIMITS, createPool, databasePool, poolUse, WEB_LIMITS } from "@/lib/database-pool";
import { prisma } from "@/lib/prisma";
import { isUnavailable } from "@/lib/unavailable";

/** The connection limits (#388), against the test database with small numbers. */
const pool = createPool({ max: 1, connectionTimeoutMillis: 300, statement_timeout: 600 });
const small = new PrismaClient({ adapter: new PrismaPg(pool) });
const sleep = (seconds: number) => small.$queryRaw`SELECT 1 AS slept FROM pg_sleep(${seconds}::float8)`;
const failure = (work: Promise<unknown>) => work.then(() => null, (error: unknown) => error);

beforeEach(() => void vi.restoreAllMocks());
afterAll(async () => {
  await small.$disconnect();
  await pool.end();
});

describe("a small pool", () => {
  it("cancels a query over the limit, and answers the next one", async () => {
    expect(isUnavailable(await failure(sleep(5)))).toBe(true);
    // Cancelled in Postgres too, not only given up on here.
    expect(await prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND state = 'active' AND query LIKE '%AS slept FROM pg_sleep%' AND pid <> pg_backend_pid()`)
      .toEqual([{ n: 0 }]);
    expect(await sleep(0)).toHaveLength(1);
  });

  it("cancels one inside a transaction, and gives the connection back", async () => {
    const error = await failure(small.$transaction((tx) => tx.$queryRaw`SELECT 1 FROM pg_sleep(5)`));
    expect(isUnavailable(error)).toBe(true);
    expect(await sleep(0)).toHaveLength(1);
    expect(pool.totalCount).toBe(1);
  });

  it("stops waiting for a connection, and works once one is free", async () => {
    const busy = failure(sleep(0.5)); // Prisma starts a query only once something waits for it.
    await vi.waitFor(() => expect(pool.totalCount - pool.idleCount).toBe(1));
    expect(isUnavailable(await failure(sleep(0)))).toBe(true);
    expect(await busy).toBeNull();
    expect(await sleep(0)).toHaveLength(1);
  });
});

describe("the process's pool", () => {
  it("is one pool, also for a second copy of the module", async () => {
    vi.resetModules();
    const copy = await import("@/lib/database-pool");
    expect(copy.databasePool).not.toBe(databasePool);
    expect(copy.databasePool()).toBe(databasePool());
  });

  it("gives the web short limits, and everything else long ones", async () => {
    expect(databasePool().options).toMatchObject(BACKGROUND_LIMITS);
    const shared = globalThis as { databasePool?: unknown };
    const mine = shared.databasePool;
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    try {
      shared.databasePool = undefined;
      expect(databasePool().options).toMatchObject(WEB_LIMITS);
    } finally {
      shared.databasePool = mine;
      vi.unstubAllEnvs();
    }
  });

  it("sends the time limit to Postgres", async () => {
    expect(await prisma.$queryRaw`SHOW statement_timeout`).toEqual([{ statement_timeout: "5min" }]);
  });
});

describe("the health check", () => {
  it("logs how busy the pool is when the database doesn't answer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(prisma, "$queryRaw").mockRejectedValue(new Error("timeout exceeded when trying to connect"));
    const response = await healthRoute();
    expect(response.status).toBe(503);
    // Public: the numbers stay in the log.
    expect(JSON.stringify(await response.json())).not.toContain("waiting");
    expect(warn).toHaveBeenCalledWith("[health] database connections:", { ...poolUse(), max: BACKGROUND_LIMITS.max });
  });
});
