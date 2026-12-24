import { Pool } from "pg";

/**
 * The process's connections to Postgres (#388), with a limit on how many
 * there are, how long to wait for one and how long a query may run. Prisma's
 * own transaction timeout doesn't stop a query that is already running;
 * Postgres cancels it after `statement_timeout`, which includes waiting for
 * locks. An error from any of these limits is `isUnavailable`.
 */

type Limits = { max: number; connectionTimeoutMillis: number; statement_timeout: number };

/** Someone is waiting for the answer. */
export const WEB_LIMITS: Limits = { max: 20, connectionTimeoutMillis: 5_000, statement_timeout: 10_000 };
/** The worker and scripts: nobody waits, and some clean-ups delete a lot in one query. */
export const BACKGROUND_LIMITS: Limits = { max: 5, connectionTimeoutMillis: 30_000, statement_timeout: 5 * 60_000 };

export const createPool = (limits: Limits) => new Pool({ connectionString: process.env.DATABASE_URL, ...limits });

/**
 * One pool per process. A production build has a copy of this file for pages
 * and another for API routes, so the pool lives on `globalThis`. Only the
 * pool: each copy keeps its own Prisma client, whose error classes its
 * `instanceof` checks need.
 */
const shared = globalThis as unknown as { databasePool?: Pool };

export function databasePool(): Pool {
  // Next.js sets NEXT_RUNTIME; the worker and scripts run without it.
  return (shared.databasePool ??= createPool(process.env.NEXT_RUNTIME ? WEB_LIMITS : BACKGROUND_LIMITS));
}

/** How busy the pool is, for logs. */
export function poolUse() {
  const { totalCount, idleCount, waitingCount, options } = databasePool();
  return { inUse: totalCount - idleCount, max: options.max, waiting: waitingCount };
}
