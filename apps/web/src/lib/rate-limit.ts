import { RateLimiterAbstract, RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import Redis from 'ioredis';
import { buildRedisOptions } from '@/lib/redis-options';
import { networkKey } from '@/lib/network-key';
import { AUTH_LIMITS } from '@aresocial/shared/validations/auth';
import { TWO_FACTOR_LIMITS } from '@aresocial/shared/validations/two-factor';


const redisClient = new Redis(buildRedisOptions());
let redisReady = false;
/** When Redis was last found unreachable; null while it works. */
let redisDownSince: number | null = null;
/** While Redis is down, wait for it at most this often, not on every request. */
const REDIS_RETRY_MS = 5_000;
let lastRedisAttempt = 0;

function getErrorMessage(reason: unknown) {
  if (reason instanceof Error) return reason.message;
  return String(reason);
}

/**
 * Redis is unreachable: every limit falls back to a per-process memory
 * limiter (#199), so brute-force protection stays on, but each server
 * process now counts on its own. Logged as an error once per outage so
 * monitoring that watches error logs picks it up.
 */
function markRedisDown(reason?: unknown) {
  if (redisDownSince === null) {
    redisDownSince = Date.now();
    const suffix = reason ? ` Reason: ${getErrorMessage(reason)}` : '';
    console.error(`ERROR: Redis is unreachable; rate limits fall back to per-process memory limits.${suffix}`);
  }
}

function markRedisUp() {
  if (redisDownSince !== null) {
    const seconds = Math.round((Date.now() - redisDownSince) / 1000);
    console.info(`Redis is reachable again after ${seconds}s; rate limits use Redis.`);
    redisDownSince = null;
  }
}

redisClient.on('error', () => {
  redisReady = false;
});

redisClient.on('ready', () => {
  redisReady = true;
  markRedisUp();
});

redisClient.on('close', () => {
  redisReady = false;
});

async function ensureRedisReady() {
  if (redisReady) return true;
  if (redisDownSince !== null && Date.now() - lastRedisAttempt < REDIS_RETRY_MS) return false;
  lastRedisAttempt = Date.now();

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
    markRedisUp();
    return true;
  } catch (error) {
    markRedisDown(error);
    return false;
  }
}

/**
 * A Redis limiter with an in-memory twin of the same size. The twin answers
 * when Redis can't, so limits never switch off (#199). rate-limiter-flexible
 * also uses it by itself when a Redis call fails midway.
 */
function makeLimiter(opts: {
  keyPrefix: string;
  points: number;
  duration: number;
  inMemoryBlockOnConsumed?: number;
}): RateLimiterRedis {
  const { keyPrefix, points, duration } = opts;
  const memory = new RateLimiterMemory({ keyPrefix, points, duration });
  const limiter = new RateLimiterRedis({ ...opts, storeClient: redisClient, insuranceLimiter: memory });
  memoryTwins.set(limiter, memory);
  return limiter;
}

const memoryTwins = new WeakMap<RateLimiterRedis, RateLimiterMemory>();

/** The limiter to ask right now: the Redis one, or its memory twin while Redis is down. */
async function activeLimiter(limiter: RateLimiterRedis): Promise<RateLimiterAbstract> {
  if (await ensureRedisReady()) return limiter;
  return memoryTwins.get(limiter) ?? limiter;
}

/** For tests: pretend Redis is down (true) or let it be found again (false). */
export function __forceRedisDownForTests(down: boolean) {
  if (down) {
    redisReady = false;
    markRedisDown('forced by test');
    lastRedisAttempt = Date.now() + 365 * 24 * 3600_000;
  } else {
    lastRedisAttempt = 0;
    redisDownSince = null;
  }
}

/** For tests: forget everything one limit has counted. */
export async function __resetLimitForTests(limiter: RateLimiterRedis) {
  const memory = new RateLimiterMemory({ keyPrefix: limiter.keyPrefix, points: limiter.points, duration: limiter.duration });
  memoryTwins.set(limiter, memory);
  // The library has this setter, but its types leave it out.
  Object.assign(limiter, { insuranceLimiter: memory });
  if (!(await ensureRedisReady())) return;
  const keys = await redisClient.keys(`${limiter.keyPrefix}:*`);
  if (keys.length > 0) await redisClient.del(keys);
}

// Limits for people who aren't signed in are per network, and a whole campus
// can be one network (#406). So they are sized for a crowd, and what must stay
// tight (wrong passwords, emails to one address) has a limit of its own. Use
// them through `checkNetworkRateLimit`.

// Login attempts, right or wrong. Checking a password is slow on purpose, so
// this also bounds the work one network can cause.
export const loginRateLimit = makeLimiter({
  keyPrefix: 'login',
  points: 120,
  duration: 60,
  inMemoryBlockOnConsumed: 121,
});

// The code step that follows, counted apart so a crowd with two-factor
// authentication fits too. Wrong codes have strict limits per account.
export const loginCodeRateLimit = makeLimiter({
  keyPrefix: 'login-code',
  points: 120,
  duration: 60,
  inMemoryBlockOnConsumed: 121,
});

// Wrong passwords per network, for any account: stops one guess against each
// of many accounts. A successful login doesn't clear it, or anyone could reset
// it with their own account.
export const loginFailureRateLimit = makeLimiter({
  keyPrefix: 'login-failure',
  points: 50,
  duration: 600,
});

// Successful logins per account: each one sends an alert email.
export const loginSuccessRateLimit = makeLimiter({
  keyPrefix: 'login-success',
  points: 20,
  duration: 600,
});

// New sign-in emails per account (#452). After these, one says there were
// more; the second limit is what makes it only one.
export const signInAlertRateLimit = makeLimiter({
  keyPrefix: 'sign-in-alert',
  points: 10,
  duration: 3600,
});
export const moreSignInsRateLimit = makeLimiter({
  keyPrefix: 'more-sign-ins',
  points: 1,
  duration: 3600,
});

// Signed-in people confirming a change with their password, per account and
// kind of change, so an open session can't be used to guess it.
export const passwordConfirmRateLimit = makeLimiter({
  keyPrefix: 'password-confirm',
  points: 5,
  duration: 60,
  inMemoryBlockOnConsumed: 6,
});

export const registerRateLimit = makeLimiter({
  keyPrefix: 'register',
  points: 100,
  duration: 600,
  inMemoryBlockOnConsumed: 101,
});

// Each sign-up sends an email, also to a made-up address, so one network
// can't go on at full speed all day.
export const registerDailyRateLimit = makeLimiter({
  keyPrefix: 'register-daily',
  points: 1_000,
  duration: 86_400,
});

// "Resend email", per network.
export const resendRateLimit = makeLimiter({
  keyPrefix: 'resend',
  points: 60,
  duration: 600,
});

// Per email address, whichever network asks, known or not. The app and the
// website count down the same wait.
export const resendAddressRateLimit = makeLimiter({
  keyPrefix: 'resend-address',
  points: 1,
  duration: AUTH_LIMITS.resendWaitSeconds,
});

export const signUpEmailRateLimit = makeLimiter({
  keyPrefix: 'sign-up-email',
  points: AUTH_LIMITS.signUpEmailsPerHour,
  duration: 3600,
});

// Emails an account asks for (password reset, address changes, staff
// verification): 1 per 5 minutes per account and kind.
export const emailRateLimit = makeLimiter({
  keyPrefix: 'email_resend',
  points: 1,
  duration: 300,
});

// A "check your email" page asks whether the email is verified yet (#306),
// about 4 times a minute: enough for 200 people waiting on one network.
export const verificationStatusRateLimit = makeLimiter({
  keyPrefix: 'verification_status',
  points: 10_000,
  duration: 600,
});

// Password-reset requests (#36), per network. Each account also gets only one
// email per 5 minutes (emailRateLimit).
export const passwordResetRateLimit = makeLimiter({
  keyPrefix: 'password_reset',
  points: 30,
  duration: 900,
});

// "This wasn't me" links (#266): opening and confirming, per network.
export const notMeRateLimit = makeLimiter({
  keyPrefix: 'not_me',
  points: 60,
  duration: 900,
});

// Reports (#113): 10 per 10 minutes per user, so one account can't flood
// the moderators. Repeating a pending report doesn't count.
export const reportRateLimit = makeLimiter({
  keyPrefix: 'report',
  points: 10,
  duration: 600,
});

// Search (#123): 60 searches a minute per user (or IP when logged out). The
// quick search asks on every pause in typing, so it gets more.
export const searchRateLimit = makeLimiter({
  keyPrefix: 'search',
  points: 60,
  duration: 60,
});

export const searchSuggestRateLimit = makeLimiter({
  keyPrefix: 'search_suggest',
  points: 120,
  duration: 60,
});

// 10 failed sign-ins per account per hour (#160), on top of the per-IP limit,
// so guessing one account's password from many IPs is slow too. Unknown
// accounts are limited the same way, so the limit says nothing about which
// accounts exist. Counts failures only (see lib/services/login.ts).
export const loginAccountRateLimit = makeLimiter({
  keyPrefix: 'login-account',
  points: 10,
  duration: 3600,
});

// Two-factor authentication (#348), per account. Wrong codes count
// failures only; the tenth in an hour sets the 15-minute lock and is then
// forgotten. Email codes: 3 sends per 10 minutes.
export const twoFactorWrongCodeRateLimit = makeLimiter({
  keyPrefix: 'two-factor-wrong',
  points: TWO_FACTOR_LIMITS.wrongCodesPerHour,
  duration: 3600,
});

export const twoFactorLockRateLimit = makeLimiter({
  keyPrefix: 'two-factor-lock',
  points: 1,
  duration: TWO_FACTOR_LIMITS.lockMinutes * 60,
});

export const twoFactorEmailRateLimit = makeLimiter({
  keyPrefix: 'two-factor-email',
  points: TWO_FACTOR_LIMITS.emailSendsPerWindow,
  duration: TWO_FACTOR_LIMITS.emailSendWindowMinutes * 60,
});

/**
 * Whether `key` has used up its points, without spending one. For limits
 * that count failures rather than attempts. Without Redis it asks the
 * memory twin (#199).
 */
export async function isRateLimited(limiter: RateLimiterRedis, key: string): Promise<boolean> {
  try {
    const res = await (await activeLimiter(limiter)).get(key);
    return res !== null && res.consumedPoints >= limiter.points;
  } catch (error) {
    markRedisDown(error);
    return false;
  }
}

/** Counts one failure against `key`. True when it goes past the limit: others got there first. */
export async function recordRateLimitHit(limiter: RateLimiterRedis, key: string): Promise<boolean> {
  try {
    const res = await (await activeLimiter(limiter)).penalty(key, 1);
    return res.consumedPoints > limiter.points;
  } catch (error) {
    markRedisDown(error);
    return false;
  }
}

/** Forgets the failures counted against `key`, e.g. after a successful sign-in. */
export async function clearRateLimit(limiter: RateLimiterRedis, key: string): Promise<void> {
  try {
    await (await activeLimiter(limiter)).delete(key);
    // Also forget what the memory twin counted during an outage.
    await memoryTwins.get(limiter)?.delete(key);
  } catch (error) {
    markRedisDown(error);
  }
}

/**
 * Spends one point of `limiter` for `identifier`. `success: false` means
 * the limit is used up. Without Redis the memory twin decides, so limits
 * stay on during an outage (#199).
 */
export async function checkRateLimit(limiter: RateLimiterRedis, identifier: string): Promise<{ success: boolean }> {
  try {
    await (await activeLimiter(limiter)).consume(identifier, 1);
    return { success: true };
  } catch (rejection) {
    if (rejection instanceof RateLimiterRes) return { success: false };
    // Neither Redis nor the memory twin could answer: a bug, not abuse.
    // Let the request through rather than lock everyone out.
    markRedisDown(rejection);
    return { success: true };
  }
}

/** `checkRateLimit` for a limit shared by everyone on the caller's network. */
export const checkNetworkRateLimit = (limiter: RateLimiterRedis, ip: string) => checkRateLimit(limiter, networkKey(ip));

// The HTTP API (#161): 300 requests a minute per signed-in user. Plenty for
// scrolling and tapping around; scraping scripts hit it. Per-action limits
// (login, reports, uploads...) still apply on top.
export const apiRateLimit = makeLimiter({
  keyPrefix: 'api',
  points: 300,
  duration: 60,
});

// The same for guests, per network. Phones waiting on "check your email" count
// here too, so 200 of them must leave room for sign-ups and logins (#406).
export const guestApiRateLimit = makeLimiter({
  keyPrefix: 'api-guest',
  points: 1_500,
  duration: 60,
});

// Media upload tickets: 60 per 10 minutes per user (a full 20-photo post
// plus retries fits easily; scripted bulk uploading does not).
export const uploadRateLimit = makeLimiter({
  keyPrefix: 'media_upload',
  points: 60,
  duration: 600,
});

// Link previews (#104): 30 per 10 minutes per user. Each one makes the
// worker fetch an outside page, so scripted probing stays slow.
export const linkPreviewRateLimit = makeLimiter({
  keyPrefix: 'link_preview',
  points: 30,
  duration: 600,
});

// Per-user limits on writing actions (#200), shared by the web's server
// actions and /api/v1 (see lib/action-limits.ts). Sized so that people
// using the app never notice them, and scripts flooding feeds,
// notifications or karma do.
export const actionRateLimits = {
  /** New posts. */
  post: makeLimiter({ keyPrefix: 'act_post', points: 10, duration: 600 }),
  /** Post edits. */
  postEdit: makeLimiter({ keyPrefix: 'act_post_edit', points: 30, duration: 600 }),
  /** New comments and comment edits. */
  comment: makeLimiter({ keyPrefix: 'act_comment', points: 30, duration: 300 }),
  /** Post and comment votes, including changing or removing one. */
  vote: makeLimiter({ keyPrefix: 'act_vote', points: 120, duration: 60 }),
  /** Saving and unsaving posts and comments. */
  save: makeLimiter({ keyPrefix: 'act_save', points: 120, duration: 60 }),
  /** New communities: each also creates member and moderator rows. */
  community: makeLimiter({ keyPrefix: 'act_community', points: 3, duration: 86_400 }),
  /** Community invites: each one notifies the invitee (#212). */
  invite: makeLimiter({ keyPrefix: 'act_invite', points: 20, duration: 3600 }),
  /** Joining, leaving, and answering invites. */
  membership: makeLimiter({ keyPrefix: 'act_membership', points: 30, duration: 600 }),
  /** New events. */
  event: makeLimiter({ keyPrefix: 'act_event', points: 10, duration: 3600 }),
  /** Event RSVPs. */
  rsvp: makeLimiter({ keyPrefix: 'act_rsvp', points: 60, duration: 600 }),
  /** Blocking and unblocking. */
  block: makeLimiter({ keyPrefix: 'act_block', points: 30, duration: 600 }),
  /** Direct messages (#59): a fast conversation fits, a spam script doesn't. */
  message: makeLimiter({ keyPrefix: 'act_message', points: 30, duration: 60 }),
  /** Signing sessions out from Settings → Devices (#266). */
  session: makeLimiter({ keyPrefix: 'act_session', points: 20, duration: 600 }),
} as const;

export type ActionLimit = keyof typeof actionRateLimits;
