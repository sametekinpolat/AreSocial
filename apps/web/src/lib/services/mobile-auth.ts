import type { MobileLoginResponse, MobileRefreshResponse, Onboarding } from "@aresocial/shared/api";
import { MobileLoginSchema, RefreshTokenSchema } from "@aresocial/shared/validations/mobile-auth";
import type { MobilePlatform, MobileSessionEnd } from "@/generated/prisma/enums";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { sendNewSignInEmail } from "@/lib/mail";
import {
  hashRefreshToken,
  isSessionId,
  MobileAuthConfigError,
  newRefreshToken,
  newSession,
  refreshTokenMatches,
  refreshTokenSession,
  signAccessToken,
  verifyAccessToken,
} from "@/lib/mobile-auth/tokens";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import { verifyPasswordLogin } from "@/lib/services/login";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { RAISE_SESSION_VERSION } from "@/lib/services/session-version";

/**
 * Mobile sign-in sessions (#160): see docs/auth/mobile-sessions.md.
 *
 * Sessions last until they are ended: logout, "log out everywhere", revoking
 * the device in settings, a password reset or change, deleting the account
 * (the row cascades), or a refresh token being used twice. Every API request
 * re-checks the session row, so ending one takes effect at once.
 */

const INVALID_CREDENTIALS = "Invalid email/username or password.";
const SIGNED_OUT = "Your session has ended. Please sign in again.";

type OnboardingFields = { username: string | null; mustSetPassword: boolean; mustChooseUsername: boolean };

export function onboardingOf(user: OnboardingFields): Onboarding {
  const needsUsername = !user.username;
  return {
    mustSetPassword: user.mustSetPassword,
    mustChooseUsername: user.mustChooseUsername,
    needsUsername,
    complete: !user.mustSetPassword && !user.mustChooseUsername && !needsUsername,
  };
}

/** Logged with ids only: tokens never reach the logs. */
function logSessionEnd(sessionId: string, userId: string, reason: MobileSessionEnd) {
  console.warn(`[mobile-auth] session ${sessionId} of user ${userId} ended: ${reason}`);
}

async function endSession(sessionId: string, userId: string, reason: MobileSessionEnd) {
  const { count } = await prisma.mobileSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
  if (count > 0 && (reason === "TOKEN_REUSE" || reason === "PASSWORD_CHANGED")) logSessionEnd(sessionId, userId, reason);
}

/** Turns a missing or bad key setup into a 500 without leaking details to the app. */
async function guardConfig<T>(work: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof MobileAuthConfigError) {
      console.error(`[mobile-auth] ${error.message}`);
      return apiFail("INTERNAL", "Mobile sign-in is not available right now.");
    }
    throw error;
  }
}

/* ── Sign in ─────────────────────────────────────────────────────────────── */

export async function mobileLogin(input: unknown, ip: string): Promise<ApiResult<MobileLoginResponse>> {
  return guardConfig(async () => {
    const { success: allowed } = await checkRateLimit(loginRateLimit, ip);
    if (!allowed) return apiFail("RATE_LIMITED", "Too many sign-in attempts. Please try again later.");

    const parsed = MobileLoginSchema.safeParse(input);
    if (!parsed.success) return apiFail("INVALID", parsed.error.issues[0]?.message ?? "Invalid sign-in details.");
    const { identifier, password, deviceName, platform } = parsed.data;

    const login = await verifyPasswordLogin(identifier, password);
    if (!login.ok) {
      return login.reason === "RATE_LIMITED"
        ? apiFail("RATE_LIMITED", "Too many failed sign-ins for this account. Please try again later.")
        : apiFail("UNAUTHORIZED", INVALID_CREDENTIALS);
    }
    const { account } = login;
    if (!account.emailVerified) return apiFail("EMAIL_NOT_VERIFIED", "Please verify your email to sign in.");

    const { sessionId, refreshToken } = newSession();
    const mobilePlatform: MobilePlatform = platform === "ios" ? "IOS" : "ANDROID";
    // Sign first: a key problem must not leave a session row behind.
    const access = await signAccessToken({ userId: account.id, sessionId, sessionVersion: account.sessionVersion });
    const session = await prisma.mobileSession.create({
      data: {
        id: sessionId,
        userId: account.id,
        refreshTokenHash: hashRefreshToken(refreshToken),
        sessionVersion: account.sessionVersion,
        deviceName,
        platform: mobilePlatform,
        lastIp: ip,
      },
      select: { createdAt: true },
    });

    if (account.email) {
      // Not awaited: a slow mail server must not slow sign-in. deliver() logs its own failures.
      void sendNewSignInEmail(account.email, { name: deviceName, platform: mobilePlatform, at: session.createdAt });
    }

    return apiOk({
      status: "signed_in" as const,
      user: { id: account.id, username: account.username, name: account.name },
      onboarding: onboardingOf(account),
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt.toISOString(),
      refreshToken,
    });
  });
}

/* ── Refresh ─────────────────────────────────────────────────────────────── */

/**
 * How long the refresh token just replaced still works, once (#208). Mobile
 * networks lose replies: the server rotates the token, the reply never
 * arrives (tunnel, app suspended, killed before secure storage finished
 * writing), and the app comes back with the old token. Without this, that
 * looks exactly like theft and signs the user out.
 *
 * It stays safe because only the token immediately before the current one
 * qualifies, only while the current one has never been used (using it moves
 * "previous" on), and only once. If a thief uses it, the app's own token
 * stops matching and its next refresh ends the session as `TOKEN_REUSE`.
 */
export const REFRESH_REUSE_GRACE_MS = 24 * 60 * 60 * 1000;

function isLostReplyRetry(
  presented: string,
  session: { previousRefreshTokenHash: string | null; rotatedAt: Date | null },
  now: Date
) {
  if (!session.previousRefreshTokenHash || !session.rotatedAt) return false;
  if (now.getTime() - session.rotatedAt.getTime() > REFRESH_REUSE_GRACE_MS) return false;
  return refreshTokenMatches(presented, session.previousRefreshTokenHash);
}

/**
 * Swaps a refresh token for a new access token and a new refresh token. A
 * token that doesn't match its session's current hash was already used: the
 * session ends, because either the app or a thief holds a stolen copy. The
 * one exception is a retry after a lost reply (`REFRESH_REUSE_GRACE_MS`).
 */
export async function mobileRefresh(input: unknown, ip: string): Promise<ApiResult<MobileRefreshResponse>> {
  return guardConfig(async () => {
    const parsed = RefreshTokenSchema.safeParse(input);
    const presented = parsed.success ? parsed.data.refreshToken : null;
    const sessionId = presented ? refreshTokenSession(presented) : null;
    if (!presented || !sessionId) return apiFail("UNAUTHORIZED", SIGNED_OUT);

    return refreshSession(presented, sessionId, ip, false);
  });
}

async function refreshSession(
  presented: string,
  sessionId: string,
  ip: string,
  raced: boolean
): Promise<ApiResult<MobileRefreshResponse>> {
  const session = await prisma.mobileSession.findUnique({
    where: { id: sessionId },
    select: {
      userId: true,
      refreshTokenHash: true,
      previousRefreshTokenHash: true,
      rotatedAt: true,
      sessionVersion: true,
      revokedAt: true,
      user: { select: { sessionVersion: true, username: true, mustSetPassword: true, mustChooseUsername: true } },
    },
  });
  if (!session) return apiFail("UNAUTHORIZED", SIGNED_OUT);

  if (session.revokedAt) {
    console.warn(`[mobile-auth] refresh attempted on ended session ${sessionId} of user ${session.userId}`);
    return apiFail("UNAUTHORIZED", SIGNED_OUT);
  }
  const now = new Date();
  const current = refreshTokenMatches(presented, session.refreshTokenHash);
  const lostReply = !current && isLostReplyRetry(presented, session, now);
  if (!current && !lostReply) {
    await endSession(sessionId, session.userId, "TOKEN_REUSE");
    return apiFail("UNAUTHORIZED", SIGNED_OUT);
  }
  if (session.sessionVersion !== session.user.sessionVersion) {
    await endSession(sessionId, session.userId, "PASSWORD_CHANGED");
    return apiFail("UNAUTHORIZED", SIGNED_OUT);
  }

  const access = await signAccessToken({ userId: session.userId, sessionId, sessionVersion: session.sessionVersion });
  const refreshToken = newRefreshToken(sessionId);
  // Only the holder of the hashes read above wins. A normal refresh
  // remembers the token it replaces; the lost-reply retry clears it, so it
  // works once.
  const { count } = await prisma.mobileSession.updateMany({
    where: {
      id: sessionId,
      refreshTokenHash: session.refreshTokenHash,
      previousRefreshTokenHash: session.previousRefreshTokenHash,
      revokedAt: null,
    },
    data: {
      refreshTokenHash: hashRefreshToken(refreshToken),
      previousRefreshTokenHash: lostReply ? null : session.refreshTokenHash,
      rotatedAt: now,
      lastUsedAt: now,
      lastIp: ip,
    },
  });
  if (count === 0) {
    // Another refresh changed the row first. Read it again once: if that
    // was this app's own duplicate refresh, the token is now the previous
    // one and passes as a retry; otherwise it is reuse.
    if (!raced) return refreshSession(presented, sessionId, ip, true);
    await endSession(sessionId, session.userId, "TOKEN_REUSE");
    return apiFail("UNAUTHORIZED", SIGNED_OUT);
  }
  if (lostReply) {
    console.info(`[mobile-auth] session ${sessionId} of user ${session.userId} retried a refresh within the grace window`);
  }

  return apiOk({
    onboarding: onboardingOf(session.user),
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken,
  });
}

/* ── Sign out ────────────────────────────────────────────────────────────── */

/**
 * Ends the session a refresh token belongs to. Always succeeds, so it says
 * nothing about the token. A stale token still ends the session: signing out
 * is what its holder asked for.
 */
export async function mobileLogout(input: unknown): Promise<ApiResult<null>> {
  const parsed = RefreshTokenSchema.safeParse(input);
  const presented = parsed.success ? parsed.data.refreshToken : null;
  const sessionId = presented ? refreshTokenSession(presented) : null;
  if (!presented || !sessionId) return apiOk(null);

  const session = await prisma.mobileSession.findUnique({
    where: { id: sessionId },
    select: { userId: true, refreshTokenHash: true, revokedAt: true },
  });
  if (session && !session.revokedAt) {
    const reason = refreshTokenMatches(presented, session.refreshTokenHash) ? "LOGOUT" : "TOKEN_REUSE";
    await endSession(sessionId, session.userId, reason);
  }
  return apiOk(null);
}

/**
 * "Log out everywhere": ends every mobile session and raises the account's
 * sessionVersion, which also signs out web sessions within
 * AUTH_LIMITS.sessionRecheckMinutes.
 */
export async function mobileLogoutEverywhere(userId: string): Promise<ApiResult<null>> {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: RAISE_SESSION_VERSION }),
    endAllMobileSessions(userId, "LOGOUT_ALL"),
  ]);
  return apiOk(null);
}

/** `updateMany` arguments that end all of a user's mobile sessions; for use inside other transactions. */
export function endAllMobileSessionsArgs(userId: string, reason: MobileSessionEnd) {
  return { where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: reason } };
}

export function endAllMobileSessions(userId: string, reason: MobileSessionEnd) {
  return prisma.mobileSession.updateMany(endAllMobileSessionsArgs(userId, reason));
}

/* ── Every API request ───────────────────────────────────────────────────── */

export type MobileAuth = { userId: string; sessionId: string; onboarding: Onboarding };

/**
 * Checks `Authorization: Bearer <access token>` and the session behind it.
 * Bearer only: `/api/v1` never reads cookies, so cross-site requests can't
 * use a signed-in browser. Until onboarding is done only routes that pass
 * `allowIncompleteOnboarding` work, like the web's proxy redirects.
 */
export async function authenticateBearer(
  request: Request,
  options: { allowIncompleteOnboarding?: boolean; allowPendingDeletion?: boolean } = {},
): Promise<ApiResult<MobileAuth>> {
  return guardConfig(async () => {
    const match = /^Bearer ([\w.-]+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!match) return apiFail("UNAUTHORIZED", "Sign in to continue.");

    const claims = await verifyAccessToken(match[1]);
    if (!claims) return apiFail("UNAUTHORIZED", "Your session has expired.");

    // One lookup by primary key per request: ended sessions stop working at once.
    const session = await prisma.mobileSession.findUnique({
      where: { id: claims.sessionId },
      select: {
        userId: true,
        sessionVersion: true,
        revokedAt: true,
        user: {
          select: {
            sessionVersion: true,
            username: true,
            mustSetPassword: true,
            mustChooseUsername: true,
            deletionScheduledAt: true,
          },
        },
      },
    });
    if (!session || session.revokedAt || session.userId !== claims.userId) return apiFail("UNAUTHORIZED", SIGNED_OUT);
    if (session.sessionVersion !== session.user.sessionVersion || claims.sessionVersion !== session.sessionVersion) {
      await endSession(claims.sessionId, session.userId, "PASSWORD_CHANGED");
      return apiFail("UNAUTHORIZED", SIGNED_OUT);
    }

    // An account waiting for deletion can only cancel it or sign out (#144).
    if (session.user.deletionScheduledAt && !options.allowPendingDeletion) {
      return apiFail("ACCOUNT_DELETION_PENDING", "Your account is scheduled for deletion. Cancel the deletion to use AreSocial again.");
    }

    const onboarding = onboardingOf(session.user);
    if (!onboarding.complete && !options.allowIncompleteOnboarding) {
      return apiFail("ONBOARDING_REQUIRED", "Finish setting up your account first.");
    }
    return apiOk({ userId: session.userId, sessionId: claims.sessionId, onboarding });
  });
}

/* ── Settings → Devices ──────────────────────────────────────────────────── */

export type MobileDevice = {
  id: string;
  deviceName: string;
  platform: MobilePlatform;
  createdAt: Date;
  lastUsedAt: Date;
};

/** Signed-in mobile devices, most recently used first. */
export async function listMobileSessions(userId: string): Promise<MobileDevice[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) return [];
  return prisma.mobileSession.findMany({
    // Sessions from before a password change are over even if not yet marked.
    where: { userId, revokedAt: null, sessionVersion: user.sessionVersion },
    orderBy: { lastUsedAt: "desc" },
    select: { id: true, deviceName: true, platform: true, createdAt: true, lastUsedAt: true },
  });
}

export async function revokeMobileSession(userId: string, sessionId: unknown): Promise<ServiceResult> {
  if (!isSessionId(sessionId)) return fail("NOT_FOUND", "That device isn't signed in.");
  const { count } = await prisma.mobileSession.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: "REVOKED" },
  });
  return count > 0 ? ok("Device signed out.") : fail("NOT_FOUND", "That device isn't signed in.");
}

/**
 * Ends one session as if its device signed out (`LOGOUT`). Used after
 * onboarding changes the email: like the web, the account must verify it and
 * sign in again (#170).
 */
export async function signOutMobileSession(userId: string, sessionId: string): Promise<void> {
  await prisma.mobileSession.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: "LOGOUT" },
  });
}

export async function revokeAllMobileSessions(userId: string): Promise<ServiceResult> {
  const { count } = await endAllMobileSessions(userId, "REVOKED");
  return ok(count === 1 ? "1 device signed out." : `${count} devices signed out.`);
}
