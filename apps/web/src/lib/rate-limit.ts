import { RateLimiterRedis } from 'rate-limiter-flexible';
import Redis, { RedisOptions } from 'ioredis';

function buildRedisOptions(): RedisOptions {
  const commonOptions: RedisOptions = {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  };

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    return {
      ...commonOptions,
      host: '127.0.0.1',
      port: 6379,
    };
  }

  try {
    const parsed = new URL(redisUrl);
    const dbFromPath = parsed.pathname && parsed.pathname !== '/'
      ? Number(parsed.pathname.slice(1))
      : undefined;

    return {
      ...commonOptions,
      host: parsed.hostname || '127.0.0.1',
      port: parsed.port ? Number(parsed.port) : 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      db: Number.isNaN(dbFromPath) ? undefined : dbFromPath,
      ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    };
  } catch {
    return {
      ...commonOptions,
      host: '127.0.0.1',
      port: 6379,
    };
  }
}

const redisClient = new Redis(buildRedisOptions());
let redisReady = false;
let loggedRedisUnavailable = false;

function getErrorMessage(reason: unknown) {
  if (reason instanceof Error) return reason.message;
  return String(reason);
}

function logRedisUnavailableOnce(reason?: unknown) {
  if (!loggedRedisUnavailable) {
    const suffix = reason ? ` Reason: ${getErrorMessage(reason)}` : '';
    console.warn(`WARNING: Rate limiting skipped because local Redis is offline or unreachable.${suffix}`);
    loggedRedisUnavailable = true;
  }
}

redisClient.on('error', () => {
  redisReady = false;
});

redisClient.on('ready', () => {
  redisReady = true;
  loggedRedisUnavailable = false;
});

redisClient.on('close', () => {
  redisReady = false;
});

async function ensureRedisReady() {
  if (redisReady) return true;

  try {
    if (redisClient.status === 'wait') {
      await redisClient.connect();
    }

    if (!redisReady) {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error('Redis ready timeout'));
        }, 1500);

        const onReady = () => {
          redisReady = true;
          cleanup();
          resolve();
        };

        const onError = (error: Error) => {
          cleanup();
          reject(error);
        };

        const cleanup = () => {
          clearTimeout(timeout);
          redisClient.off('ready', onReady);
          redisClient.off('error', onError);
        };

        redisClient.once('ready', onReady);
        redisClient.once('error', onError);
      });
    }

    await redisClient.ping();
    redisReady = true;
    loggedRedisUnavailable = false;
    return true;
  } catch (error) {
    logRedisUnavailableOnce(error);
    return false;
  }
}

// Allow 5 login attempts per 1 minute
export const loginRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'login',
  points: 5,
  duration: 60, 
  inMemoryBlockOnConsumed: 6,
});

// Allow 3 registration attempts per 10 minutes
export const registerRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'register',
  points: 3,
  duration: 600, // 10 minutes
  inMemoryBlockOnConsumed: 4,
});

// Allow 1 resend verification email per 5 minutes
export const emailRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'email_resend',
  points: 1,
  duration: 300,
});

// Password-reset requests (#36): 5 per 15 minutes per IP. Each address can
// also get only one email per 5 minutes (emailRateLimit, keyed by address).
export const passwordResetRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'password_reset',
  points: 5,
  duration: 900,
});

// Reports (#113): 10 per 10 minutes per user, so one account can't flood
// the moderators. Repeating a pending report doesn't count.
export const reportRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'report',
  points: 10,
  duration: 600,
});

// Search (#123): 60 searches a minute per user (or IP when logged out). The
// quick search asks on every pause in typing, so it gets more.
export const searchRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'search',
  points: 60,
  duration: 60,
});

export const searchSuggestRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'search_suggest',
  points: 120,
  duration: 60,
});

// 10 failed sign-ins per account per hour (#160), on top of the per-IP limit,
// so guessing one account's password from many IPs is slow too. Unknown
// accounts are limited the same way, so the limit says nothing about which
// accounts exist. Counts failures only (see lib/services/login.ts).
export const loginAccountRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'login-account',
  points: 10,
  duration: 3600,
});

/**
 * Whether `key` has used up its points, without spending one. For limits
 * that count failures rather than attempts. Fails open without Redis, like
 * checkRateLimit.
 */
export async function isRateLimited(limiter: RateLimiterRedis, key: string): Promise<boolean> {
  if (!(await ensureRedisReady())) return false;
  try {
    const res = await limiter.get(key);
    return res !== null && res.consumedPoints >= limiter.points;
  } catch (error) {
    logRedisUnavailableOnce(error);
    return false;
  }
}

/** Counts one failure against `key`. */
export async function recordRateLimitHit(limiter: RateLimiterRedis, key: string): Promise<void> {
  if (!(await ensureRedisReady())) return;
  try {
    await limiter.penalty(key, 1);
  } catch (error) {
    logRedisUnavailableOnce(error);
  }
}

/** Forgets the failures counted against `key`, e.g. after a successful sign-in. */
export async function clearRateLimit(limiter: RateLimiterRedis, key: string): Promise<void> {
  if (!(await ensureRedisReady())) return;
  try {
    await limiter.delete(key);
  } catch (error) {
    logRedisUnavailableOnce(error);
  }
}

// Helper function to handle rate limits
export async function checkRateLimit(
  limiter: RateLimiterRedis, 
  identifier: string
) {
  const isRedisAvailable = await ensureRedisReady();
  if (!isRedisAvailable) {
    return { success: true };
  }

  try {
    await limiter.consume(identifier, 1);
    return { success: true };
  } catch (rejection) {
    
    if (rejection instanceof Error) {
      logRedisUnavailableOnce();
      return { success: true }; 
    }
    // Rate limit hit
    return { success: false };
  }
}


// The HTTP API (#161): 300 requests a minute per signed-in user, or per IP
// for guests. Plenty for scrolling and tapping around; scraping scripts hit
// it. Per-action limits (login, reports, uploads...) still apply on top.
export const apiRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'api',
  points: 300,
  duration: 60,
});

// Media upload tickets: 60 per 10 minutes per user (a full 20-photo post
// plus retries fits easily; scripted bulk uploading does not).
export const uploadRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'media_upload',
  points: 60,
  duration: 600,
});

// Link previews (#104): 30 per 10 minutes per user. Each one makes the
// worker fetch an outside page, so scripted probing stays slow.
export const linkPreviewRateLimit = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'link_preview',
  points: 30,
  duration: 600,
});
