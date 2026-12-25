import Redis from "ioredis";
import { buildRedisOptions } from "@/lib/redis-options";

/**
 * How many emails were sent today (UTC), by the web server and the worker
 * together (#406). EMAIL_DAILY_LIMIT is what the email plan allows; near it
 * and at it, one line each goes to the error log. Nothing is held back here:
 * choosing which emails wait is #452's.
 */

/** The share of the daily limit that logs a warning. */
export const EMAIL_WARNING_SHARE = 0.7;
const KEEP_SECONDS = 3 * 86_400;

export const emailCountKey = (now = new Date()) => `emails:${now.toISOString().slice(0, 10)}`;

/** The plan's daily limit, or null when it isn't set or isn't a positive whole number: then emails are only counted. */
export function emailDailyLimit(env: Record<string, string | undefined> = process.env): number | null {
  const limit = Number(env.EMAIL_DAILY_LIMIT);
  return Number.isInteger(limit) && limit > 0 ? limit : null;
}

let client: Redis | null = null;

function redis(): Redis {
  if (!client) {
    // Connects on first use. The first count waits for the connection.
    client = new Redis({ ...buildRedisOptions(), enableOfflineQueue: true });
    client.on("error", () => {});
  }
  return client;
}

/** Counts one attempt to send. Never throws: an email goes out whether or not it could be counted. */
export async function countEmail(): Promise<void> {
  try {
    const key = emailCountKey();
    const count = await redis().incr(key);
    if (count === 1) await redis().expire(key, KEEP_SECONDS);

    const limit = emailDailyLimit();
    if (limit === null) return;
    // Each number comes up once a day, so each line is logged once.
    if (count === limit) console.error(`ERROR: the daily email limit is reached: ${count} of ${limit}. More emails may be refused today.`);
    else if (count === Math.ceil(limit * EMAIL_WARNING_SHARE)) console.warn(`WARNING: ${count} of today's ${limit} emails are used.`);
  } catch (error) {
    console.error("An email couldn't be counted:", error instanceof Error ? error.message : error);
  }
}

/** For tests. */
export function __closeEmailCounterForTests() {
  client?.disconnect();
  client = null;
}
