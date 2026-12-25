import { sessionOrigin, type SessionKind } from "@aresocial/shared/sessions";
import { sendNewSignInEmail, type SignInTwoFactorNote } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { checkNetworkRateLimit, notMeRateLimit } from "@/lib/rate-limit";
import { sendPasswordResetLink } from "@/lib/services/password-reset";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { cancelPendingLinks, lockAccount } from "@/lib/services/account-tokens";
import { unmatchablePasswordHash } from "@/lib/services/login";
import { RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { clearNotMeLinks, endSessionsArgs } from "@/lib/services/sessions";
import { hashEmailToken, newEmailToken } from "@/lib/tokens";
import { browserLabel } from "@/lib/user-agent";

/**
 * The new sign-in email and its "This wasn't me" link (#266).
 *
 * Every new web or app sign-in emails the account: what signed in, from
 * where, when. The link holds a single-use token; only its SHA-256 hash is
 * kept, on the session row, until NOT_ME_TTL_DAYS pass. Opening the link
 * only shows a page (mail scanners open links); its button ends every web
 * and mobile session, raises sessionVersion, turns the password off (#396)
 * and sends a password reset link, since whoever signed in knows the
 * password. It works signed out, so it still helps if the intruder changed
 * the password.
 */

export const NOT_ME_TTL_DAYS = 14;
const NOT_ME_TTL_MS = NOT_ME_TTL_DAYS * 86_400_000;

const BAD_LINK = "This link has expired or was already used. If someone else is signed in to your account, reset your password.";
const RATE_LIMITED = "Too many attempts. Please wait a few minutes and try again.";

const PLATFORM = { IOS: "iOS", ANDROID: "Android" } as const;

/**
 * Gives a new session its "This wasn't me" token and emails the account.
 * The database write is awaited; the email isn't (SMTP must not slow
 * sign-in, and `deliver` logs its own failures).
 */
export async function sendSignInAlert(
  kind: SessionKind,
  sessionId: string,
  now = new Date(),
  twoFactor?: SignInTwoFactorNote
): Promise<void> {
  const token = newEmailToken();
  const data = { notMeTokenHash: hashEmailToken(token), notMeExpiresAt: new Date(now.getTime() + NOT_ME_TTL_MS) };
  const place = { createdAt: true, lastIp: true, city: true, country: true, network: true, user: { select: { email: true } } } as const;

  const session =
    kind === "web"
      ? await prisma.webSession.update({ where: { id: sessionId }, data, select: { ...place, userAgent: true } })
      : await prisma.mobileSession.update({ where: { id: sessionId }, data, select: { ...place, deviceName: true, platform: true } });
  if (!session.user.email) return;

  const label =
    "userAgent" in session ? browserLabel(session.userAgent) : `${session.deviceName} (${PLATFORM[session.platform]})`;
  void sendNewSignInEmail(session.user.email, {
    label,
    kind,
    at: session.createdAt,
    origin: sessionOrigin({ ...session, ip: session.lastIp }),
    notMeToken: token,
    notMeDays: NOT_ME_TTL_DAYS,
    twoFactor,
  }).catch((error) => console.error("sendNewSignInEmail failed", error));
}

/**
 * A fresh "This wasn't me" token for a session, for an email about a change
 * it made (#348). It replaces the session's earlier token: the newest email
 * holds the working link, and an older one says it has expired. Null when
 * the session has ended or isn't the user's.
 */
export async function issueNotMeToken(kind: SessionKind, sessionId: string | null | undefined, userId: string, now = new Date()) {
  if (!sessionId) return null;
  const token = newEmailToken();
  const where = { id: sessionId, userId, revokedAt: null };
  const data = { notMeTokenHash: hashEmailToken(token), notMeExpiresAt: new Date(now.getTime() + NOT_ME_TTL_MS) };
  const { count } =
    kind === "web" ? await prisma.webSession.updateMany({ where, data }) : await prisma.mobileSession.updateMany({ where, data });
  return count > 0 ? token : null;
}

/** The session a "This wasn't me" token belongs to, while it is valid. */
async function findByToken(token: unknown, now: Date) {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return null;
  const where = { notMeTokenHash: hashEmailToken(token), notMeExpiresAt: { gt: now } };
  const select = { id: true, userId: true, createdAt: true, notMeExpiresAt: true, lastIp: true, city: true, country: true, network: true } as const;
  const web = await prisma.webSession.findFirst({ where, select: { ...select, userAgent: true } });
  if (web) return { kind: "web" as const, label: browserLabel(web.userAgent), ...web };
  const mobile = await prisma.mobileSession.findFirst({ where, select: { ...select, deviceName: true } });
  return mobile ? { kind: "mobile" as const, label: mobile.deviceName, ...mobile } : null;
}

export type NotMeLink = { label: string; signedInAt: string; origin: string };

/** For the confirmation page: is the link still good, and which sign-in is it about? Spends nothing. */
export async function checkNotMeToken(token: unknown, ip: string, now = new Date()): Promise<ServiceResult<NotMeLink>> {
  const { success } = await checkNetworkRateLimit(notMeRateLimit, ip);
  if (!success) return fail("RATE_LIMITED", RATE_LIMITED);
  const session = await findByToken(token, now);
  if (!session) return fail("NOT_FOUND", BAD_LINK);
  return ok("", {
    label: session.label,
    signedInAt: session.createdAt.toISOString(),
    origin: sessionOrigin({ ...session, ip: session.lastIp }),
  });
}

/**
 * What the owner does next: open the emailed reset link after the password
 * was turned off (`reset`), the same without a password to turn off
 * (`linked`), or log in, because no link was sent (`log_in`).
 */
export type NotMeNext = "reset" | "linked" | "log_in";

/**
 * "This wasn't me": ends every session of the account at once, uses up
 * every "This wasn't me" link it has, cancels the other emailed links that
 * could change the account, turns the password off and emails a reset link.
 *
 * The reset link is the way back in, so the password stays when that link
 * wouldn't reach the address this one was sent to.
 */
export async function confirmNotMe(token: unknown, ip: string, now = new Date()): Promise<ServiceResult<{ next: NotMeNext }>> {
  const { success } = await checkNetworkRateLimit(notMeRateLimit, ip);
  if (!success) return fail("RATE_LIMITED", RATE_LIMITED);
  const session = await findByToken(token, now);
  if (!session) return fail("NOT_FOUND", BAD_LINK);

  const sentAt = session.notMeExpiresAt!.getTime() - NOT_ME_TTL_MS;
  const replacement = await unmatchablePasswordHash();

  const user = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, session.userId);
    // Spending the token first makes a double press a no-op.
    const spend = { where: { id: session.id, notMeTokenHash: { not: null } }, data: { notMeTokenHash: null, notMeExpiresAt: null } };
    const { count } =
      session.kind === "web" ? await tx.webSession.updateMany(spend) : await tx.mobileSession.updateMany(spend);
    if (count === 0) return null;
    // Links asked for by whoever signed in must not outlive their session (#395).
    await cancelPendingLinks(tx, session.userId);

    await clearNotMeLinks(tx, session.userId);
    await tx.webSession.updateMany(endSessionsArgs(session.userId, "NOT_ME"));
    await tx.mobileSession.updateMany(endSessionsArgs(session.userId, "NOT_ME"));

    const { id, email, emailVerified, passwordHash } = await tx.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { id: true, email: true, emailVerified: true, passwordHash: true },
    });
    // Every contact address change sets emailVerified.
    const resetTo = emailVerified && emailVerified.getTime() > sentAt ? null : email;
    // Without a password, null has to stay: it means "signs in with a provider".
    const turnOff = resetTo !== null && passwordHash !== null;
    await tx.user.update({
      where: { id },
      data: { ...RAISE_SESSION_VERSION, ...(turnOff ? { passwordHash: replacement } : {}) },
    });
    return { id, resetTo, turnOff };
  });
  if (!user) return fail("NOT_FOUND", BAD_LINK);

  console.warn(`[sessions] "This wasn't me" confirmed for user ${user.id}; every session ended`);
  if (user.resetTo) await sendPasswordResetLink({ id: user.id, email: user.resetTo });
  const next = !user.resetTo ? "log_in" : user.turnOff ? "reset" : "linked";
  return ok("Every session on your account is signed out.", { next });
}
