import bcrypt from "bcryptjs";
import {
  isRecoveryCodeShape,
  TWO_FACTOR_LIMITS,
  TwoFactorConfirmSchema,
  TwoFactorEmailCodeSchema,
  TwoFactorLoginSchema,
  TwoFactorMethodSchema,
  TwoFactorCodeSchema,
  TwoFactorPasswordSchema,
  type TwoFactorMethodName,
} from "@aresocial/shared/validations/two-factor";
import type { TrustedDeviceItem, TwoFactorStatus } from "@aresocial/shared/api";
import type { MobilePlatformName } from "@aresocial/shared/validations/mobile-auth";
import type { Prisma, TwoFactorMethodType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  sendTwoFactorChangeEmail,
  sendTwoFactorCodeEmail,
  sendTwoFactorLockedEmail,
  sendTwoFactorResetDoneEmail,
  sendTwoFactorResetRequestedEmail,
  type SignInTwoFactorNote,
  type TwoFactorChange,
} from "@/lib/mail";
import {
  checkRateLimit,
  clearRateLimit,
  isRateLimited,
  passwordConfirmRateLimit,
  recordRateLimitHit,
  twoFactorEmailRateLimit,
  twoFactorLockRateLimit,
  twoFactorWrongCodeRateLimit,
} from "@/lib/rate-limit";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { issueSessionProof, RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { endSessionsArgs, type CurrentSession } from "@/lib/services/sessions";
import { issueNotMeToken } from "@/lib/services/not-me";
import { deleteExpiredTokens } from "@/lib/tokens";
import {
  codeHash,
  decryptSecret,
  encryptSecret,
  formatRecoveryCode,
  hashToken,
  newEmailCode,
  newRecoveryCode,
  newToken,
} from "@/lib/two-factor/crypto";
import { matchTotp, newTotpSecret, totpUri } from "@/lib/two-factor/totp";
import { normalizeUsername } from "@/lib/username";
import { browserLabel } from "@/lib/user-agent";
import { canUseGlobalModeratorTools } from "@/lib/moderation/global-moderator";

/**
 * Two-factor authentication (#37, #348). See docs/auth/two-factor.md.
 *
 * - Sign-in: a correct password on an account with 2FA gives a challenge,
 *   not a session. The code (or a recovery code) with the challenge opens
 *   the session. A remembered device skips the code, never the password.
 * - Settings: turning a method on, adding and removing methods, new recovery
 *   codes, turning 2FA off and remembered devices.
 * - Moderators: global moderators need an authenticator app for their
 *   tools, and can reset someone's 2FA, which takes effect after 72 hours.
 *
 * Challenges and remembered devices carry the account's sessionVersion, so
 * whatever raises it (a password change or reset, turning 2FA on or off, a
 * reset, "This wasn't me", deleting the account) ends them too.
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const METHOD_NAME: Record<TwoFactorMethodType, TwoFactorMethodName> = { TOTP: "totp", EMAIL: "email" };
const METHOD_TYPE: Record<TwoFactorMethodName, TwoFactorMethodType> = { totp: "TOTP", email: "EMAIL" };
const METHOD_LABEL: Record<TwoFactorMethodType, string> = { TOTP: "Authenticator app", EMAIL: "Email codes" };

const CHALLENGE_GONE = "This sign-in has expired. Enter your password again.";
const TOO_MANY_FOR_CHALLENGE = "Too many wrong codes. Enter your password again.";
const LOCKED = `Too many wrong codes. Try again in ${TWO_FACTOR_LIMITS.lockMinutes} minutes.`;
const WRONG_CODE = "That code isn't right. Check it and try again.";
const EMAIL_LIMITED = `You can get ${TWO_FACTOR_LIMITS.emailSendsPerWindow} codes every ${TWO_FACTOR_LIMITS.emailSendWindowMinutes} minutes. Use the newest one, or wait a few minutes.`;

/** Said when a code couldn't be emailed (#404), with what else works. `methods` is empty while the first one is being set up. */
function codeNotSent(methods: { type: TwoFactorMethodType }[]): string {
  if (methods.length === 0) return "We couldn't send the code. Please try again in a few minutes.";
  const other = methods.some((m) => m.type === "TOTP") ? "your authenticator app or a recovery code" : "a recovery code";
  return `We couldn't send the code. Use ${other}, or try again in a few minutes.`;
}

/** Where an email code for this account is kept: VerificationToken, newest only. */
const emailCodeIdentifier = (userId: string) => `2fa:${userId}`;

type Tx = Prisma.TransactionClient;

/* ── Methods and codes ────────────────────────────────────────────────────── */

/** The account's confirmed methods. 2FA is on when `twoFactorEnabledAt` is set and there is at least one. */
async function confirmedMethods(userId: string, db: Tx | typeof prisma = prisma) {
  return db.twoFactorMethod.findMany({
    where: { userId, confirmedAt: { not: null } },
    select: { id: true, type: true, secretEncrypted: true, lastUsedStep: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

/** Whether a password sign-in of this account needs the second step. */
export async function twoFactorEnabled(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { twoFactorEnabledAt: true } });
  if (!user?.twoFactorEnabledAt) return false;
  return (await prisma.twoFactorMethod.count({ where: { userId, confirmedAt: { not: null } } })) > 0;
}

/** Spends an emailed code if it is this account's newest and still valid. */
async function spendEmailCode(userId: string, code: string, now: Date): Promise<boolean> {
  const { count } = await prisma.verificationToken.deleteMany({
    where: { identifier: emailCodeIdentifier(userId), token: codeHash(userId, "email", code), expires: { gt: now } },
  });
  return count > 0;
}

/** Spends an authenticator code: the step it belongs to must be newer than the last one used. */
async function spendTotpCode(method: { id: string; secretEncrypted: string | null; lastUsedStep: number | null }, code: string, now: Date) {
  if (!method.secretEncrypted) return false;
  const step = matchTotp(decryptSecret(method.secretEncrypted), code, now.getTime(), method.lastUsedStep);
  if (step === null) return false;
  // Conditional, so two requests with the same code can't both pass.
  const { count } = await prisma.twoFactorMethod.updateMany({
    where: { id: method.id, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }] },
    data: { lastUsedStep: step },
  });
  return count === 1;
}

type CodeUsed = "totp" | "email" | "recovery";

/** Checks a code against every method the account has, and spends it. */
async function spendCode(userId: string, code: string, now: Date): Promise<CodeUsed | null> {
  if (isRecoveryCodeShape(code)) {
    const { count } = await prisma.recoveryCode.updateMany({
      where: { userId, codeHash: codeHash(userId, "recovery", code), usedAt: null },
      data: { usedAt: now },
    });
    return count === 1 ? "recovery" : null;
  }
  const methods = await confirmedMethods(userId);
  const totp = methods.find((m) => m.type === "TOTP");
  if (totp && (await spendTotpCode(totp, code, now))) return "totp";
  if (methods.some((m) => m.type === "EMAIL") && (await spendEmailCode(userId, code, now))) return "email";
  return null;
}

const isLocked = (userId: string) => isRateLimited(twoFactorLockRateLimit, userId);

/**
 * Counts a wrong code. The tenth in an hour locks the second step for
 * TWO_FACTOR_LIMITS.lockMinutes and emails the account.
 */
async function recordWrongCode(userId: string): Promise<void> {
  await recordRateLimitHit(twoFactorWrongCodeRateLimit, userId);
  if (!(await isRateLimited(twoFactorWrongCodeRateLimit, userId))) return;
  await checkRateLimit(twoFactorLockRateLimit, userId);
  await clearRateLimit(twoFactorWrongCodeRateLimit, userId);
  console.warn(`[two-factor] second step locked for user ${userId}: too many wrong codes`);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (user?.email) void sendTwoFactorLockedEmail(user.email).catch((error) => console.error("sendTwoFactorLockedEmail failed", error));
}

/**
 * Emails a new code and makes it the only one that works. `others` is what
 * the person can use instead when it can't be sent.
 */
async function emailCode(userId: string, email: string, others: { type: TwoFactorMethodType }[], now: Date): Promise<ServiceResult> {
  const { success } = await checkRateLimit(twoFactorEmailRateLimit, userId);
  if (!success) return fail("RATE_LIMITED", EMAIL_LIMITED);
  const code = newEmailCode();
  await deleteExpiredTokens(now);
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: emailCodeIdentifier(userId) } }),
    prisma.verificationToken.create({
      data: {
        identifier: emailCodeIdentifier(userId),
        token: codeHash(userId, "email", code),
        expires: new Date(now.getTime() + TWO_FACTOR_LIMITS.emailCodeMinutes * MINUTE),
      },
    }),
  ]);
  try {
    await sendTwoFactorCodeEmail(email, code);
  } catch (error) {
    // The code stays valid: a server that answered too late may still deliver it.
    console.error("sendTwoFactorCodeEmail failed", error);
    return fail("INTERNAL", codeNotSent(others));
  }
  return ok(`We sent a code to ${maskEmail(email)}.`);
}

/** "s•••@istanbularel.edu.tr": enough to recognise, not enough to learn the address. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "your email";
  return `${local[0]}•••@${domain}`;
}

/** Ten new recovery codes, replacing the old ones. Returns them formatted, to show once. */
async function replaceRecoveryCodes(tx: Tx, userId: string): Promise<string[]> {
  const codes = Array.from({ length: TWO_FACTOR_LIMITS.recoveryCodeCount }, newRecoveryCode);
  await tx.recoveryCode.deleteMany({ where: { userId } });
  await tx.recoveryCode.createMany({ data: codes.map((code) => ({ userId, codeHash: codeHash(userId, "recovery", code) })) });
  return codes.map(formatRecoveryCode);
}

/* ── Sign-in ──────────────────────────────────────────────────────────────── */

export type SignInClient =
  | { kind: "web"; userAgent: string | null }
  | { kind: "mobile"; deviceName: string; platform: MobilePlatformName };

export type SecondStep =
  | { needed: false }
  | { needed: true; challenge: string; expiresAt: Date; methods: TwoFactorMethodName[] };

/**
 * After a correct password: whether a code is needed, and if so a new
 * challenge for it. A valid remembered-device token skips the code.
 */
export async function beginSecondStep(
  account: { id: string; sessionVersion: number },
  client: SignInClient,
  trustedDeviceToken?: string | null,
  now = new Date()
): Promise<SecondStep> {
  const user = await prisma.user.findUnique({ where: { id: account.id }, select: { twoFactorEnabledAt: true } });
  if (!user?.twoFactorEnabledAt) return { needed: false };
  const methods = await confirmedMethods(account.id);
  if (methods.length === 0) return { needed: false };

  if (trustedDeviceToken && (await acceptTrustedDevice(account, client.kind, trustedDeviceToken, now))) return { needed: false };

  const challenge = newToken();
  const expiresAt = new Date(now.getTime() + TWO_FACTOR_LIMITS.challengeMinutes * MINUTE);
  await prisma.twoFactorChallenge.deleteMany({ where: { userId: account.id, expiresAt: { lt: now } } });
  await prisma.twoFactorChallenge.create({
    data: {
      userId: account.id,
      tokenHash: hashToken(challenge),
      sessionVersion: account.sessionVersion,
      client: client.kind === "web" ? "WEB" : "MOBILE",
      deviceName: client.kind === "mobile" ? client.deviceName : null,
      platform: client.kind === "mobile" ? (client.platform === "ios" ? "IOS" : "ANDROID") : null,
      expiresAt,
    },
    select: { id: true },
  });
  return { needed: true, challenge, expiresAt, methods: methods.map((m) => METHOD_NAME[m.type]) };
}

/** A challenge that can still be answered, with its account. */
async function liveChallenge(token: string, now: Date) {
  const row = await prisma.twoFactorChallenge.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      userId: true,
      sessionVersion: true,
      client: true,
      deviceName: true,
      platform: true,
      wrongAttempts: true,
      expiresAt: true,
      usedAt: true,
      user: { select: { email: true, sessionVersion: true, twoFactorEnabledAt: true } },
    },
  });
  if (!row || row.usedAt || row.expiresAt <= now) return null;
  if (row.wrongAttempts >= TWO_FACTOR_LIMITS.wrongCodesPerChallenge) return null;
  if (row.user.sessionVersion !== row.sessionVersion || !row.user.twoFactorEnabledAt) return null;
  return row;
}

/** "Email me a code" on the code step. */
export async function sendSignInEmailCode(input: unknown, now = new Date()): Promise<ServiceResult> {
  const parsed = TwoFactorEmailCodeSchema.safeParse(input);
  if (!parsed.success) return fail("NOT_FOUND", CHALLENGE_GONE);
  const challenge = await liveChallenge(parsed.data.challenge, now);
  if (!challenge) return fail("NOT_FOUND", CHALLENGE_GONE);
  const methods = await confirmedMethods(challenge.userId);
  if (!methods.some((m) => m.type === "EMAIL") || !challenge.user.email) {
    return fail("FORBIDDEN", "Email codes aren't turned on for this account. Use your authenticator app or a recovery code.");
  }
  return emailCode(challenge.userId, challenge.user.email, methods, now);
}

/** The account a passed second step signs in, with how it was passed. */
export type SecondStepPassed = {
  account: {
    id: string;
    name: string | null;
    email: string | null;
    username: string | null;
    mustSetPassword: boolean;
    mustChooseUsername: boolean;
    sessionVersion: number;
  };
  /** The app's device, from the password step. */
  device: { deviceName: string; platform: MobilePlatformName } | null;
  /** For the new sign-in email. */
  note: SignInTwoFactorNote | undefined;
  /** Set when "Remember this device" was ticked: the raw token for the cookie or the app. */
  trustedDeviceToken: string | null;
};

/**
 * The second step: the challenge and a code. On success the challenge is
 * spent and the caller opens the session. `trustedDeviceToken` lets the web
 * choose the token it puts in its cookie; otherwise one is made.
 */
export async function completeSecondStep(
  input: unknown,
  client: SignInClient,
  { trustedDeviceToken, now = new Date() }: { trustedDeviceToken?: string; now?: Date } = {}
): Promise<ServiceResult<SecondStepPassed>> {
  const parsed = TwoFactorLoginSchema.safeParse(input);
  if (!parsed.success) {
    const challengeBad = parsed.error.issues.some((issue) => issue.path[0] === "challenge");
    return challengeBad ? fail("NOT_FOUND", CHALLENGE_GONE) : invalid(parsed.error, WRONG_CODE);
  }
  const { challenge: token, code, rememberDevice } = parsed.data;

  const challenge = await liveChallenge(token, now);
  if (!challenge) return fail("NOT_FOUND", CHALLENGE_GONE);
  if ((challenge.client === "WEB") !== (client.kind === "web")) return fail("NOT_FOUND", CHALLENGE_GONE);
  if (await isLocked(challenge.userId)) return fail("RATE_LIMITED", LOCKED);

  const used = await spendCode(challenge.userId, code, now);
  if (!used) {
    const { wrongAttempts } = await prisma.twoFactorChallenge.update({
      where: { id: challenge.id },
      data: { wrongAttempts: { increment: 1 } },
      select: { wrongAttempts: true },
    });
    await recordWrongCode(challenge.userId);
    if (await isLocked(challenge.userId)) return fail("RATE_LIMITED", LOCKED);
    return wrongAttempts >= TWO_FACTOR_LIMITS.wrongCodesPerChallenge
      ? fail("NOT_FOUND", TOO_MANY_FOR_CHALLENGE)
      : fail("INVALID", WRONG_CODE);
  }

  // Spent once: a second request with the same challenge finds it used.
  const { count } = await prisma.twoFactorChallenge.updateMany({
    where: { id: challenge.id, usedAt: null },
    data: { usedAt: now },
  });
  if (count === 0) return fail("NOT_FOUND", CHALLENGE_GONE);
  await clearRateLimit(twoFactorWrongCodeRateLimit, challenge.userId);

  const account = await prisma.user.findUnique({
    where: { id: challenge.userId },
    select: { id: true, name: true, email: true, username: true, mustSetPassword: true, mustChooseUsername: true, sessionVersion: true },
  });
  if (!account || account.sessionVersion !== challenge.sessionVersion) return fail("NOT_FOUND", CHALLENGE_GONE);

  const note: SignInTwoFactorNote = {};
  if (used === "recovery") {
    note.recoveryCodesLeft = await prisma.recoveryCode.count({ where: { userId: account.id, usedAt: null } });
    console.warn(`[two-factor] recovery code used by user ${account.id}; ${note.recoveryCodesLeft} left`);
  }

  let rememberedToken: string | null = null;
  if (rememberDevice) {
    rememberedToken = trustedDeviceToken ?? newToken();
    const label = client.kind === "web" ? browserLabel(client.userAgent) : client.deviceName;
    await prisma.trustedDevice.create({
      data: {
        userId: account.id,
        tokenHash: hashToken(rememberedToken),
        sessionVersion: account.sessionVersion,
        client: client.kind === "web" ? "WEB" : "MOBILE",
        label,
        expiresAt: new Date(now.getTime() + TWO_FACTOR_LIMITS.trustedDeviceDays * DAY),
      },
      select: { id: true },
    });
    note.deviceRemembered = true;
  }

  const device =
    challenge.client === "MOBILE" && challenge.deviceName && challenge.platform
      ? { deviceName: challenge.deviceName, platform: challenge.platform === "IOS" ? ("ios" as const) : ("android" as const) }
      : null;
  return ok("Signed in.", {
    account,
    device,
    note: Object.keys(note).length ? note : undefined,
    trustedDeviceToken: rememberedToken,
  });
}

/* ── Remembered devices ───────────────────────────────────────────────────── */

const liveTrustedDevice = (userId: string, sessionVersion: number, now: Date) =>
  ({ userId, sessionVersion, revokedAt: null, expiresAt: { gt: now } }) as const;

/** Whether `token` is a valid remembered device of this account and kind; records its use. */
async function acceptTrustedDevice(
  account: { id: string; sessionVersion: number },
  kind: SignInClient["kind"],
  token: string,
  now: Date
): Promise<boolean> {
  if (token.length < 20 || token.length > 200) return false;
  const { count } = await prisma.trustedDevice.updateMany({
    where: {
      ...liveTrustedDevice(account.id, account.sessionVersion, now),
      tokenHash: hashToken(token),
      client: kind === "web" ? "WEB" : "MOBILE",
    },
    data: { lastUsedAt: now },
  });
  return count === 1;
}

/** Settings → Devices: remembered devices. `currentToken` marks the one asking. */
export async function listTrustedDevices(userId: string, currentToken?: string | null, now = new Date()): Promise<TrustedDeviceItem[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) return [];
  const currentHash = currentToken ? hashToken(currentToken) : null;
  const rows = await prisma.trustedDevice.findMany({
    where: liveTrustedDevice(userId, user.sessionVersion, now),
    orderBy: { lastUsedAt: "desc" },
    select: { id: true, client: true, label: true, createdAt: true, lastUsedAt: true, expiresAt: true, tokenHash: true },
  });
  return rows.map((row) => ({
    id: row.id,
    kind: row.client === "WEB" ? ("web" as const) : ("mobile" as const),
    label: row.label,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    current: row.tokenHash === currentHash,
  }));
}

/** Forgets one remembered device: it will be asked for a code again. */
export async function forgetTrustedDevice(userId: string, id: unknown, now = new Date()): Promise<ServiceResult> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return fail("NOT_FOUND", "That device isn't remembered.");
  const { count } = await prisma.trustedDevice.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: now } });
  return count > 0 ? ok("Device forgotten. It will be asked for a code next time.") : fail("NOT_FOUND", "That device isn't remembered.");
}

export async function forgetAllTrustedDevices(userId: string, now = new Date()): Promise<ServiceResult> {
  const { count } = await prisma.trustedDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  return ok(count === 1 ? "1 device forgotten." : `${count} devices forgotten.`);
}

/* ── Settings ─────────────────────────────────────────────────────────────── */

/**
 * Whether to suggest 2FA ("Protect your account"): community moderators and
 * verified staff without it. Not global moderators, who must have it, nor
 * accounts without a password, which can't turn it on. One query, since the
 * home page asks on every load.
 */
export async function shouldSuggestTwoFactor(userId: string): Promise<boolean> {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      twoFactorEnabledAt: null,
      passwordHash: { not: null },
      globalMod: null,
      OR: [{ moderations: { some: {} } }, { badges: { some: { badge: { category: "UNIVERSITY_STAFF" } } } }],
    },
    select: { id: true },
  });
  return user !== null;
}

/** `GET /me/two-factor` and the web's Settings card. */
export async function getTwoFactorStatus(userId: string): Promise<TwoFactorStatus | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      twoFactorEnabledAt: true,
      twoFactorResetAt: true,
      globalMod: { select: { userId: true } },
    },
  });
  if (!user) return null;
  const methods = await confirmedMethods(userId);
  const enabled = Boolean(user.twoFactorEnabledAt) && methods.length > 0;
  const hasTotp = enabled && methods.some((m) => m.type === "TOTP");
  const recoveryCodesLeft = enabled ? await prisma.recoveryCode.count({ where: { userId, usedAt: null } }) : 0;
  return {
    enabled,
    methods: enabled ? methods.map((m) => ({ method: METHOD_NAME[m.type], addedAt: m.createdAt.toISOString() })) : [],
    recoveryCodesLeft,
    required: Boolean(user.globalMod) && !hasTotp,
    suggested: !enabled && (await shouldSuggestTwoFactor(userId)),
    pendingResetAt: user.twoFactorResetAt?.toISOString() ?? null,
  };
}

/**
 * Starts adding the authenticator app, with the password: a new secret, saved unconfirmed,
 * replacing any earlier unfinished one. It counts once a code confirms it.
 */
export async function startTotpSetup(userId: string, input: unknown): Promise<ServiceResult<{ secret: string; uri: string }>> {
  const checked = await checkPassword(userId, input);
  if (!checked.ok) return checked;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { username: true, email: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  const existing = await prisma.twoFactorMethod.findUnique({ where: { userId_type: { userId, type: "TOTP" } }, select: { confirmedAt: true } });
  if (existing?.confirmedAt) return fail("CONFLICT", "Your authenticator app is already set up. Remove it first to set up a new one.");

  return guard("startTotpSetup", "Couldn't start the setup. Please try again.", async () => {
    const secret = newTotpSecret();
    const secretEncrypted = encryptSecret(secret);
    await prisma.twoFactorMethod.upsert({
      where: { userId_type: { userId, type: "TOTP" } },
      create: { userId, type: "TOTP", secretEncrypted },
      update: { secretEncrypted, lastUsedStep: null, createdAt: new Date() },
    });
    return ok("Scan the code with your authenticator app, then enter the 6-digit code it shows.", {
      secret,
      uri: totpUri(secret, user.username ?? user.email ?? "account"),
    });
  });
}

/** Starts adding email codes: sends a code to the account address. */
export async function startEmailSetup(userId: string, input: unknown, now = new Date()): Promise<ServiceResult> {
  const checked = await checkPassword(userId, input);
  if (!checked.ok) return checked;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } });
  if (!user?.email || !user.emailVerified) return fail("FORBIDDEN", "Your account needs a verified email address for email codes.");
  const existing = await prisma.twoFactorMethod.findUnique({ where: { userId_type: { userId, type: "EMAIL" } }, select: { confirmedAt: true } });
  if (existing?.confirmedAt) return fail("CONFLICT", "Email codes are already set up.");
  if (!existing) await prisma.twoFactorMethod.create({ data: { userId, type: "EMAIL" }, select: { id: true } });
  return emailCode(userId, user.email, [], now);
}

/** A code by email for confirming a change in Settings, for accounts with email codes or setting them up. */
export async function sendSettingsEmailCode(userId: string, now = new Date()): Promise<ServiceResult> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  const method = await prisma.twoFactorMethod.findUnique({ where: { userId_type: { userId, type: "EMAIL" } }, select: { confirmedAt: true } });
  if (!user?.email || !method) return fail("FORBIDDEN", "Email codes aren't set up. Use your authenticator app or a recovery code.");
  // Not confirmed yet: this code is for setting the method up, so no other code can replace it.
  return emailCode(userId, user.email, method.confirmedAt ? await confirmedMethods(userId) : [], now);
}

export type TwoFactorChanged = {
  message: string;
  /** Formatted, to show once; only when 2FA was turned on or new codes were made. */
  recoveryCodes?: string[];
  /** Set when other sessions were ended: the web hands the proof to update(), the app gets a new access token. */
  sessionProof?: string;
  sessionVersion?: number;
};

/**
 * Raises sessionVersion and ends every other session, keeping the one
 * asking, as a password change does (#299). A kept phone moves to the new
 * version so its refresh token keeps working.
 */
async function endOtherSessions(tx: Tx, userId: string, keep: CurrentSession, data: Prisma.UserUpdateInput = {}) {
  const { sessionVersion } = await tx.user.update({
    where: { id: userId },
    data: { ...data, ...RAISE_SESSION_VERSION },
    select: { sessionVersion: true },
  });
  const keepWeb = keep?.kind === "web" ? keep.id : null;
  const keepMobile = keep?.kind === "mobile" ? keep.id : null;
  await tx.webSession.updateMany(endSessionsArgs(userId, "TWO_FACTOR_CHANGED", keepWeb));
  await tx.mobileSession.updateMany(endSessionsArgs(userId, "TWO_FACTOR_CHANGED", keepMobile));
  if (keepMobile) await tx.mobileSession.updateMany({ where: { id: keepMobile, userId, revokedAt: null }, data: { sessionVersion } });
  return sessionVersion;
}

/** Emails a change, with the "This wasn't me" link of the session that made it. */
async function notifyChange(userId: string, change: TwoFactorChange, acting: CurrentSession) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user?.email) return;
  const notMe = acting ? await issueNotMeToken(acting.kind, acting.id, userId) : null;
  void sendTwoFactorChangeEmail(user.email, change, notMe).catch((error) => console.error("sendTwoFactorChangeEmail failed", error));
}

/**
 * Confirms a method with its first code. The first method turns 2FA on:
 * recovery codes are made and every other session ends.
 */
export async function confirmMethod(
  userId: string,
  method: unknown,
  input: unknown,
  acting: CurrentSession,
  now = new Date()
): Promise<ServiceResult<TwoFactorChanged>> {
  const methodName = TwoFactorMethodSchema.safeParse(method);
  if (!methodName.success) return invalid(methodName.error, "Choose a method.");
  const parsed = TwoFactorConfirmSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, WRONG_CODE);
  const type = METHOD_TYPE[methodName.data];
  const { code } = parsed.data;
  if (isRecoveryCodeShape(code)) return fail("INVALID", "Enter the 6-digit code.");

  const pending = await prisma.twoFactorMethod.findUnique({
    where: { userId_type: { userId, type } },
    select: { id: true, confirmedAt: true, secretEncrypted: true, lastUsedStep: true },
  });
  if (!pending) return fail("NOT_FOUND", "Start the setup again.");
  if (pending.confirmedAt) return fail("CONFLICT", `${METHOD_LABEL[type]} is already set up.`);
  if (await isLocked(userId)) return fail("RATE_LIMITED", LOCKED);

  const right = type === "TOTP" ? await spendTotpCode(pending, code, now) : await spendEmailCode(userId, code, now);
  if (!right) {
    await recordWrongCode(userId);
    return fail("INVALID", WRONG_CODE);
  }

  return guard("confirmMethod", "Couldn't finish the setup. Please try again.", async () => {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { twoFactorEnabledAt: true } });
      await tx.twoFactorMethod.update({ where: { id: pending.id }, data: { confirmedAt: now } });
      if (user.twoFactorEnabledAt) return { turnedOn: false as const };
      const recoveryCodes = await replaceRecoveryCodes(tx, userId);
      const sessionVersion = await endOtherSessions(tx, userId, acting, { twoFactorEnabledAt: now });
      return { turnedOn: true as const, recoveryCodes, sessionVersion };
    });

    if (!result.turnedOn) {
      await notifyChange(userId, { change: "method_added", method: METHOD_LABEL[type] }, acting);
      return ok(`${METHOD_LABEL[type]} added.`, { message: `${METHOD_LABEL[type]} added.` });
    }
    await clearRateLimit(twoFactorWrongCodeRateLimit, userId);
    await notifyChange(userId, { change: "enabled" }, acting);
    const message = "Two-factor authentication is on. Other devices were signed out.";
    return ok(message, {
      message,
      recoveryCodes: result.recoveryCodes,
      sessionProof: issueSessionProof(userId, result.sessionVersion),
      sessionVersion: result.sessionVersion,
    });
  });
}

/**
 * The account's password (`{ password }`), for every change here. Adding a
 * method needs it too (#349): otherwise anyone at an unlocked computer could
 * add their own authenticator and lock the owner out.
 */
async function checkPassword(userId: string, input: unknown): Promise<ServiceResult> {
  // Read apart from the rest of the input: the password only ever meets
  // bcrypt (TwoFactorStartSchema is the same shape, for clients).
  const fields: Record<string, unknown> = typeof input === "object" && input !== null ? { ...input } : {};
  const password = TwoFactorPasswordSchema.safeParse(fields.password);
  if (!password.success) return invalid(password.error, "Enter your password.");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) return fail("NOT_FOUND", "Account not found.");
  if (!user.passwordHash) return fail("FORBIDDEN", "Set a password first.");

  // The same budget as changing the password, so this can't be used to guess it.
  const { success } = await checkRateLimit(passwordConfirmRateLimit, `two-factor-proof:${userId}`);
  if (!success) return fail("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.");
  if (!(await bcrypt.compare(password.data, user.passwordHash))) return fail("INVALID", "Your password is incorrect.");
  return ok("");
}

/**
 * Proof that the account's owner is asking, not someone at a device left
 * signed in: the password, and a current code (or a recovery code) when 2FA
 * is on. For changes that could cost the owner the account, such as a new
 * email address (#394). Input: `{ password, code? }`.
 */
export async function confirmIdentity(userId: string, input: unknown, now = new Date()): Promise<ServiceResult> {
  // The two halves are read and checked apart: the password in
  // checkPassword, the code only by the code checks (TwoFactorProofSchema is
  // the same shape, for clients).
  const fields: Record<string, unknown> = typeof input === "object" && input !== null ? { ...input } : {};
  if (!(await twoFactorEnabled(userId))) return checkPassword(userId, input);
  const code = TwoFactorCodeSchema.safeParse(fields.code);
  if (!code.success) return invalid(code.error, "Enter a code.");
  if (await isLocked(userId)) return fail("RATE_LIMITED", LOCKED);
  const password = await checkPassword(userId, input);
  if (!password.ok) return password;

  const used = await spendCode(userId, code.data, now);
  if (!used) {
    await recordWrongCode(userId);
    return fail("INVALID", WRONG_CODE);
  }
  await clearRateLimit(twoFactorWrongCodeRateLimit, userId);
  return ok("");
}

/** The same proof for changes to 2FA itself, which has to be on. */
async function checkProof(userId: string, input: unknown, now: Date): Promise<ServiceResult> {
  if (!(await twoFactorEnabled(userId))) return fail("CONFLICT", "Two-factor authentication is off.");
  return confirmIdentity(userId, input, now);
}

/** Removes a method. The last one can't be removed: turn 2FA off instead. */
export async function removeMethod(userId: string, method: unknown, proof: unknown, acting: CurrentSession, now = new Date()): Promise<ServiceResult> {
  const methodName = TwoFactorMethodSchema.safeParse(method);
  if (!methodName.success) return invalid(methodName.error, "Choose a method.");
  const type = METHOD_TYPE[methodName.data];
  const methods = await confirmedMethods(userId);
  if (!methods.some((m) => m.type === type)) return fail("NOT_FOUND", `${METHOD_LABEL[type]} isn't set up.`);
  if (methods.length === 1) return fail("CONFLICT", "This is your only method. Turn two-factor authentication off instead.");

  const checked = await checkProof(userId, proof, now);
  if (!checked.ok) return checked;
  await prisma.twoFactorMethod.deleteMany({ where: { userId, type } });
  await notifyChange(userId, { change: "method_removed", method: METHOD_LABEL[type] }, acting);
  return ok(`${METHOD_LABEL[type]} removed.`);
}

/** Ten new recovery codes; the old ones stop working. */
export async function renewRecoveryCodes(userId: string, proof: unknown, acting: CurrentSession, now = new Date()): Promise<ServiceResult<TwoFactorChanged>> {
  const checked = await checkProof(userId, proof, now);
  if (!checked.ok) return checked;
  return guard("renewRecoveryCodes", "Couldn't make new codes. Please try again.", async () => {
    const recoveryCodes = await prisma.$transaction((tx) => replaceRecoveryCodes(tx, userId));
    await notifyChange(userId, { change: "recovery_codes_renewed" }, acting);
    const message = "New recovery codes made. The old ones no longer work.";
    return ok(message, { message, recoveryCodes });
  });
}

/** Deletes every method, code and remembered device, and clears a pending reset. */
async function clearTwoFactor(tx: Tx, userId: string, now: Date) {
  await tx.twoFactorMethod.deleteMany({ where: { userId } });
  await tx.recoveryCode.deleteMany({ where: { userId } });
  await tx.twoFactorChallenge.deleteMany({ where: { userId } });
  await tx.trustedDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  await tx.verificationToken.deleteMany({ where: { identifier: emailCodeIdentifier(userId) } });
}

const OFF = { twoFactorEnabledAt: null, twoFactorResetAt: null, twoFactorResetCancelHash: null } as const;

/** Turns 2FA off. Every other session ends; this one stays. */
export async function disableTwoFactor(userId: string, proof: unknown, acting: CurrentSession, now = new Date()): Promise<ServiceResult<TwoFactorChanged>> {
  const checked = await checkProof(userId, proof, now);
  if (!checked.ok) return checked;
  return guard("disableTwoFactor", "Couldn't turn two-factor authentication off. Please try again.", async () => {
    const sessionVersion = await prisma.$transaction(async (tx) => {
      await clearTwoFactor(tx, userId, now);
      return endOtherSessions(tx, userId, acting, OFF);
    });
    await notifyChange(userId, { change: "disabled" }, acting);
    const message = "Two-factor authentication is off. Other devices were signed out.";
    return ok(message, { message, sessionProof: issueSessionProof(userId, sessionVersion), sessionVersion });
  });
}

/* ── Moderators ───────────────────────────────────────────────────────────── */

/** An account as /moderation/accounts shows it (#349). */
export type ModeratedAccount = {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  twoFactor: { enabled: boolean; pendingResetAt: string | null };
};

/** Finds an account by its exact username ("ada", "@ada", "u/ada"), for global moderators. */
export async function lookUpAccount(moderatorId: string, input: unknown): Promise<ServiceResult<ModeratedAccount>> {
  if (!(await canUseGlobalModeratorTools(moderatorId))) return fail("FORBIDDEN", "Only global moderators can look up accounts.");
  const username = typeof input === "string" ? normalizeUsername(input) : "";
  if (!username) return fail("INVALID", "Enter a username.");
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, name: true, image: true, deletedAt: true, twoFactorEnabledAt: true, twoFactorResetAt: true },
  });
  if (!user?.username || user.deletedAt) return fail("NOT_FOUND", `No account called u/${username}.`);
  return ok("", {
    id: user.id,
    username: user.username,
    name: user.name,
    image: user.image,
    twoFactor: { enabled: Boolean(user.twoFactorEnabledAt), pendingResetAt: user.twoFactorResetAt?.toISOString() ?? null },
  });
}

/**
 * A global moderator asks to reset someone's 2FA, after checking who they
 * are (#351). It takes effect after TWO_FACTOR_LIMITS.resetDelayHours; the
 * account is emailed a link that cancels it. Logged in ModLog.
 */
export async function requestTwoFactorReset(
  moderatorId: string,
  targetUserId: string,
  note: unknown,
  now = new Date()
): Promise<ServiceResult<{ takesEffectAt: string }>> {
  if (!(await canUseGlobalModeratorTools(moderatorId))) return fail("FORBIDDEN", "Only global moderators can reset two-factor authentication.");
  if (moderatorId === targetUserId) return fail("FORBIDDEN", "Turn your own two-factor authentication off in Settings.");
  const reason = typeof note === "string" ? note.trim().slice(0, TWO_FACTOR_LIMITS.resetNoteMax) : "";
  if (!reason) return fail("INVALID", "Say how you checked who they are.");

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { email: true, twoFactorEnabledAt: true, twoFactorResetAt: true, deletedAt: true },
  });
  if (!target || target.deletedAt) return fail("NOT_FOUND", "Account not found.");
  if (!target.twoFactorEnabledAt) return fail("CONFLICT", "This account doesn't use two-factor authentication.");
  if (target.twoFactorResetAt) return fail("CONFLICT", "A reset is already waiting for this account.");

  const takesEffectAt = new Date(now.getTime() + TWO_FACTOR_LIMITS.resetDelayHours * 60 * MINUTE);
  const cancelToken = newToken();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: targetUserId },
      data: { twoFactorResetAt: takesEffectAt, twoFactorResetCancelHash: hashToken(cancelToken) },
    }),
    prisma.modLog.create({
      data: {
        moderatorId,
        action: "RESET_TWO_FACTOR",
        targetUserId,
        details: { reason, takesEffectAt: takesEffectAt.toISOString() },
      },
    }),
  ]);
  if (target.email) {
    void sendTwoFactorResetRequestedEmail(target.email, takesEffectAt, cancelToken).catch((error) =>
      console.error("sendTwoFactorResetRequestedEmail failed", error)
    );
  }
  return ok(`Two-factor authentication will be reset in ${TWO_FACTOR_LIMITS.resetDelayHours} hours.`, { takesEffectAt: takesEffectAt.toISOString() });
}

/** A moderator cancels a waiting reset. Logged in ModLog. */
export async function cancelTwoFactorResetAsModerator(moderatorId: string, targetUserId: string): Promise<ServiceResult> {
  if (!(await canUseGlobalModeratorTools(moderatorId))) return fail("FORBIDDEN", "Only global moderators can cancel a reset.");
  const { count } = await prisma.user.updateMany({
    where: { id: targetUserId, twoFactorResetAt: { not: null } },
    data: { twoFactorResetAt: null, twoFactorResetCancelHash: null },
  });
  if (count === 0) return fail("NOT_FOUND", "No reset is waiting for this account.");
  await prisma.modLog.create({ data: { moderatorId, action: "CANCEL_TWO_FACTOR_RESET", targetUserId } });
  return ok("Reset cancelled.");
}

/** The account cancels a waiting reset: signed in from Settings, or signed out with the emailed link. */
export async function cancelOwnTwoFactorReset(userId: string): Promise<ServiceResult> {
  const { count } = await prisma.user.updateMany({
    where: { id: userId, twoFactorResetAt: { not: null } },
    data: { twoFactorResetAt: null, twoFactorResetCancelHash: null },
  });
  if (count === 0) return fail("NOT_FOUND", "No reset is waiting for your account.");
  console.warn(`[two-factor] user ${userId} cancelled a reset of their two-factor authentication`);
  return ok("Reset cancelled. Your two-factor authentication stays on.");
}

/** The account whose waiting reset this emailed token cancels. */
async function findByCancelToken(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return null;
  const user = await prisma.user.findUnique({
    where: { twoFactorResetCancelHash: hashToken(token) },
    select: { id: true, twoFactorResetAt: true },
  });
  return user?.twoFactorResetAt ? { id: user.id, takesEffectAt: user.twoFactorResetAt } : null;
}

const CANCEL_LINK_GONE = "This link has expired or was already used.";

/** For the page behind the link (#349): is a reset still waiting, and until when? Changes nothing. */
export async function checkTwoFactorResetLink(token: unknown): Promise<ServiceResult<{ takesEffectAt: string }>> {
  const found = await findByCancelToken(token);
  return found ? ok("", { takesEffectAt: found.takesEffectAt.toISOString() }) : fail("NOT_FOUND", CANCEL_LINK_GONE);
}

export async function cancelTwoFactorResetByLink(token: unknown): Promise<ServiceResult> {
  const found = await findByCancelToken(token);
  return found ? cancelOwnTwoFactorReset(found.id) : fail("NOT_FOUND", CANCEL_LINK_GONE);
}

/**
 * Applies resets whose wait is over, and removes spent challenges. Run
 * hourly by the worker. Every session of a reset account ends.
 */
export async function runTwoFactorMaintenance(now = new Date()): Promise<{ reset: number; challengesRemoved: number }> {
  const due = await prisma.user.findMany({
    where: { twoFactorResetAt: { lte: now } },
    select: { id: true, email: true },
    take: 500,
  });
  let reset = 0;
  for (const user of due) {
    const applied = await prisma.$transaction(async (tx) => {
      // Re-checked inside: a cancel since the read wins.
      const { count } = await tx.user.updateMany({ where: { id: user.id, twoFactorResetAt: { lte: now } }, data: OFF });
      if (count === 0) return false;
      await clearTwoFactor(tx, user.id, now);
      await endOtherSessions(tx, user.id, null);
      return true;
    });
    if (!applied) continue;
    reset++;
    console.warn(`[two-factor] reset of user ${user.id} took effect`);
    if (user.email) void sendTwoFactorResetDoneEmail(user.email).catch((error) => console.error("sendTwoFactorResetDoneEmail failed", error));
  }
  const { count: challengesRemoved } = await prisma.twoFactorChallenge.deleteMany({
    where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }] },
  });
  return { reset, challengesRemoved };
}
