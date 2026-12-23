import type { z } from "zod";
import type { MobileLoginResponse, MobileRefreshResponse, MobileSignedIn, Onboarding, VerifyEmailResponse } from "@aresocial/shared/api";
import {
  MobileLoginSchema,
  RefreshTokenSchema,
  type MobilePlatformName,
  type VerifyEmailLinkSchema,
} from "@aresocial/shared/validations/mobile-auth";
import type { MobilePlatform, SessionEnd } from "@/generated/prisma/enums";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import {
  hashRefreshToken,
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
import { verifyPasswordLogin, type LoginAccount } from "@/lib/services/login";
import { RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { endSessionsArgs, locationColumns, signedOutReason } from "@/lib/services/sessions";
import { signedOutMessage } from "@aresocial/shared/sessions";
import { sendSignInAlert } from "@/lib/services/not-me";
import { checkSignUpLink, verifySignUpWithPassword } from "@/lib/services/signup-link";
import { signInAfterVerification } from "@/lib/services/signup-proof";
import { beginSecondStep, completeSecondStep, twoFactorEnabled } from "@/lib/services/two-factor";
import type { SignInTwoFactorNote } from "@/lib/mail";

/**
 * Mobile sign-in sessions (#160): see docs/auth/mobile-sessions.md.
 *
 * Sessions last until they are ended: logout, "log out everywhere", revoking
 * the device in settings, a password reset or change, deleting the account,
 * or a refresh token being used twice. Ended rows are kept for the legal
 * retention period (#266, #267). Every API request
 * re-checks the session row, so ending one takes effect at once.
 */

const INVALID_CREDENTIALS = "Invalid email/username or password.";
const SIGNED_OUT = signedOutMessage();

type OnboardingFields = { username: string | null; mustSetPassword: boolean; mustChooseUsername: boolean };

export function onboardingOf(user: OnboardingFields): Onboarding {
  // OAuth onboarding is gone (#274): every account signs up with a username.
  // Kept in the response for app builds that still read it.
  const needsUsername = false;
  return {
    mustSetPassword: user.mustSetPassword,
    mustChooseUsername: user.mustChooseUsername,
    needsUsername,
    complete: !user.mustSetPassword && !user.mustChooseUsername && !needsUsername,
  };
}

/** Logged with ids only: tokens never reach the logs. */
function logSessionEnd(sessionId: string, userId: string, reason: SessionEnd) {
  console.warn(`[mobile-auth] session ${sessionId} of user ${userId} ended: ${reason}`);
}

async function endSession(sessionId: string, userId: string, reason: SessionEnd) {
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
  return guardConfig<MobileLoginResponse>(async () => {
    const { success: allowed } = await checkRateLimit(loginRateLimit, ip);
    if (!allowed) return apiFail("RATE_LIMITED", "Too many sign-in attempts. Please try again later.");

    const parsed = MobileLoginSchema.safeParse(input);
    if (!parsed.success) return apiFail("INVALID", parsed.error.issues[0]?.message ?? "Invalid sign-in details.");
    const { identifier, password, deviceName, platform, trustedDeviceToken } = parsed.data;

    const login = await verifyPasswordLogin(identifier, password);
    if (!login.ok) {
      return login.reason === "RATE_LIMITED"
        ? apiFail("RATE_LIMITED", "Too many failed sign-ins for this account. Please try again later.")
        : apiFail("UNAUTHORIZED", INVALID_CREDENTIALS);
    }
    const { account } = login;
    if (!account.emailVerified) return apiFail("EMAIL_NOT_VERIFIED", "Please verify your email to sign in.");

    // Two-factor authentication (#348): no tokens until the code step,
    // unless this phone is remembered.
    const secondStep = await beginSecondStep(account, { kind: "mobile", deviceName, platform }, trustedDeviceToken);
    if (secondStep.needed) {
      return apiOk({
        status: "two_factor_required" as const,
        challenge: secondStep.challenge,
        challengeExpiresAt: secondStep.expiresAt.toISOString(),
        methods: secondStep.methods,
      });
    }
    return apiOk(await startMobileSession(account, { deviceName, platform }, ip));
  });
}

/**
 * The code step (#348): the challenge from `/auth/login` and a code. Opens
 * the session the password step described. With "Remember this device" the
 * answer carries `trustedDeviceToken` for the next password sign-in.
 */
export async function mobileLoginTwoFactor(input: unknown, ip: string): Promise<ApiResult<MobileSignedIn>> {
  return guardConfig(async () => {
    const { success: allowed } = await checkRateLimit(loginRateLimit, ip);
    if (!allowed) return apiFail("RATE_LIMITED", "Too many sign-in attempts. Please try again later.");

    // The device comes from the challenge; this placeholder only says "an app".
    const result = await completeSecondStep(input, { kind: "mobile", deviceName: "", platform: "android" });
    if (!result.ok) return result.code === "NOT_FOUND" ? apiFail("UNAUTHORIZED", result.error) : result;
    const { account, device, note, trustedDeviceToken } = result.data;
    if (!device) return apiFail("UNAUTHORIZED", "This sign-in has expired. Enter your password again.");
    const session = await startMobileSession(account, device, ip, { twoFactorNote: note });
    return apiOk(trustedDeviceToken ? { ...session, trustedDeviceToken } : session);
  });
}

type SessionAccount = Omit<LoginAccount, "emailVerified" | "email">;

/**
 * Opens a mobile session for an account that just proved who it is (a
 * password, or the sign-up link with this device's proof, #306) and returns
 * the sign-in answer. `alert: false` skips the "new sign-in" email, as the
 * web does after verifying: the user is signing up, not signing in elsewhere.
 */
export async function startMobileSession(
  account: SessionAccount,
  device: { deviceName: string; platform: MobilePlatformName },
  ip: string,
  { alert = true, twoFactorNote }: { alert?: boolean; twoFactorNote?: SignInTwoFactorNote } = {}
): Promise<MobileSignedIn> {
  const { sessionId, refreshToken } = newSession();
  const mobilePlatform: MobilePlatform = device.platform === "ios" ? "IOS" : "ANDROID";
  // Sign first: a key problem must not leave a session row behind.
  const access = await signAccessToken({ userId: account.id, sessionId, sessionVersion: account.sessionVersion });
  const location = await locationColumns(ip);
  await prisma.mobileSession.create({
    data: {
      id: sessionId,
      userId: account.id,
      refreshTokenHash: hashRefreshToken(refreshToken),
      sessionVersion: account.sessionVersion,
      deviceName: device.deviceName,
      platform: mobilePlatform,
      signInIp: location.lastIp,
      ...location,
    },
    select: { id: true },
  });

  // Emails the account with a "This wasn't me" link (#266); SMTP isn't awaited.
  if (alert) await sendSignInAlert("mobile", sessionId, new Date(), twoFactorNote);

  return {
    status: "signed_in" as const,
    user: { id: account.id, username: account.username, name: account.name },
    onboarding: onboardingOf(account),
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken,
  };
}

/* ── Sign-up link ────────────────────────────────────────────────────────── */

/** For app versions from before the password step (#397), which only send the token. */
const LINK_PASSWORD_REQUIRED = "Enter your password to verify this account. If the app doesn't ask for it, update it or open the link in your browser.";

/**
 * The sign-up verification link opened in the app (#272, #306). With the
 * proof the register call gave this device, and the device's name, the link
 * also signs in: link + proof is the web's "same browser" rule (#155), so
 * someone who registered with another person's address is never signed in
 * when that person clicks. Without a matching proof it needs the account's
 * password (#397), and only verifies: the app then logs in as usual, so the
 * second step and the sign-in alert work like for any other sign-in.
 */
export async function mobileVerifyEmail(input: z.infer<typeof VerifyEmailLinkSchema>, ip: string): Promise<ApiResult<VerifyEmailResponse>> {
  return guardConfig<VerifyEmailResponse>(async () => {
    const { token, proof, password, deviceName, platform } = input;
    if (proof && deviceName && platform) {
      const account = await signInAfterVerification(token, proof);
      // Only brand-new accounts get here; never skip a second step (#348).
      if (account && !(await twoFactorEnabled(account.id))) {
        const session = await startMobileSession(account, { deviceName, platform }, ip, { alert: false });
        return apiOk({ ...session, message: "Your email is verified. Welcome!" });
      }
    }
    if (!password) {
      const link = await checkSignUpLink(token);
      return link.ok ? apiFail("INVALID", LINK_PASSWORD_REQUIRED) : link;
    }

    const { success: allowed } = await checkRateLimit(loginRateLimit, ip);
    if (!allowed) return apiFail("RATE_LIMITED", "Too many sign-in attempts. Please try again later.");
    const result = await verifySignUpWithPassword(token, password);
    return result.ok ? apiOk({ status: "verified" as const, email: result.data.email, message: result.message }) : result;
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
      revokedReason: true,
      lastIp: true,
      user: { select: { sessionVersion: true, username: true, mustSetPassword: true, mustChooseUsername: true } },
    },
  });
  if (!session) return apiFail("UNAUTHORIZED", SIGNED_OUT);

  if (session.revokedAt) {
    console.warn(`[mobile-auth] refresh attempted on ended session ${sessionId} of user ${session.userId}`);
    // The app shows this message on its login screen (#303).
    return apiFail("UNAUTHORIZED", signedOutMessage(signedOutReason(session.revokedReason)));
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
    return apiFail("UNAUTHORIZED", signedOutMessage("password_changed"));
  }

  const access = await signAccessToken({ userId: session.userId, sessionId, sessionVersion: session.sessionVersion });
  const refreshToken = newRefreshToken(sessionId);
  // Resolve the place only when the address changed (#266).
  const location = await locationColumns(ip);
  const moved = location.lastIp !== null && location.lastIp !== session.lastIp;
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
      ...(moved ? location : {}),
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
 * "Log out everywhere": ends every web and mobile session at once (#266)
 * and raises the account's sessionVersion.
 */
export async function mobileLogoutEverywhere(userId: string): Promise<ApiResult<null>> {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: RAISE_SESSION_VERSION }),
    prisma.mobileSession.updateMany(endSessionsArgs(userId, "LOGOUT_ALL")),
    prisma.webSession.updateMany(endSessionsArgs(userId, "LOGOUT_ALL")),
  ]);
  return apiOk(null);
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
    if (session.sessionVersion !== session.user.sessionVersion) {
      await endSession(claims.sessionId, session.userId, "PASSWORD_CHANGED");
      return apiFail("UNAUTHORIZED", SIGNED_OUT);
    }
    // A token from before this phone changed the password (#269): the
    // session itself moved on, so only the token is stale. The app
    // refreshes on a 401 and carries on.
    if (claims.sessionVersion !== session.sessionVersion) return apiFail("UNAUTHORIZED", "Your session has expired.");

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
