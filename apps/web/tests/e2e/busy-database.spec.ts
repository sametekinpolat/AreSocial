import { Pool } from "pg";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";
import { one } from "./db";
import { as, expect, test } from "./fixtures";

/** The production server's connection limit (WEB_LIMITS.max in lib/database-pool.ts). */
const MAX = 20;

/**
 * #388: more requests than connections. Locking the session table holds up
 * every request's session check, so the server's connections fill up.
 */
test.describe("a busy database", () => {
  test.use(as("member"));

  test("pages and API routes share one pool, and whoever waits too long is told to try again", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const holder = await pool.connect();
    try {
      await holder.query(`BEGIN; LOCK TABLE "WebSession" IN ACCESS EXCLUSIVE MODE`);
      const requests = Array.from({ length: 30 }, () => [page.request.get("/api/unread"), page.request.get("/saved")]).flat();

      const waiting = () =>
        one<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        ).then(({ n }) => n);
      await expect.poll(waiting).toBe(MAX);
      // Two pools would go on past it.
      await page.waitForTimeout(1_500);
      expect(await waiting()).toBe(MAX);

      // Longer than anyone waits for a connection, shorter than a query may take.
      await page.waitForTimeout(4_500);
      await holder.query("COMMIT");

      const answers = await Promise.all(requests);
      const api = answers.filter((r) => r.url().endsWith("/api/unread"));
      expect(new Set(api.map((r) => r.status()))).toEqual(new Set([200, 503]));
      expect(await api.find((r) => r.status() === 503)!.json()).toEqual({ error: UNAVAILABLE_MESSAGE });
      // Nobody was signed out, and the server is fine again.
      expect((await page.request.get("/api/unread")).status()).toBe(200);
    } finally {
      await holder.query("ROLLBACK").catch(() => {});
      holder.release();
      await pool.end();
    }
  });
});
