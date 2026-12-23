import { createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendSignInMethodEmail } from "@/lib/mail";
import { configuredOAuthProviders, providerLabel, type OAuthProvider } from "@/lib/auth-providers";
import { BCRYPT_ROUNDS } from "@/lib/services/account";
import { fail, invalid, ok, type ServiceResult } from "@/lib/services/result";
import type { BrowserSession } from "@/lib/services/session-version";
import { confirmIdentity } from "@/lib/services/two-factor";
import { AUTH_LIMITS, ResetPasswordSchema } from "@aresocial/shared/validations/auth";
import { passwordStrengthError } from "@aresocial/shared/password-strength";

/**
 * Settings → Sign-in methods (#147): connect and disconnect OAuth providers,
 * and give an OAuth-only account a password.
 *
 * Connecting is Auth.js's own account linking: starting a provider's sign-in
 * while signed in links that provider account to the current user. A
 * provider account that already belongs to another AreSocial user is refused
 * by Auth.js (`OAuthAccountNotLinked`); accounts are never merged.
 *
 * It needs an active session and the password, and a code when 2FA is on
 * (#392): a connected provider is a lasting way in that skips our second
 * step. See docs/auth/connecting-providers.md.
 *
 * An account always keeps at least one way to sign in. Every change sends a
 * security email.
 */

/** Emails a security note; never fails the change that triggered it. */
async function notify(userId: string, change: "added" | "removed", method: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user?.email) return;
  await sendSignInMethodEmail(user.email, { change, method: providerLabel(method) }).catch((error) =>
    console.error("Sign-in method email failed:", error)
  );
}

/**
 * Called by Auth.js after it linked a provider account (`events.linkAccount`).
 * That also happens when someone signs up with a provider, so the email only
 * goes out when the account already had another way to sign in.
 */
export async function onProviderLinked(userId: string, provider: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, _count: { select: { accounts: true } } },
  });
  if (!user || (!user.passwordHash && user._count.accounts <= 1)) return false;
  await notify(userId, "added", provider);
  return true;
}

/** The account's linked providers this deployment can still sign in with, in display order (#38). */
export async function linkedSignInProviders(userId: string): Promise<OAuthProvider[]> {
  const accounts = await prisma.account.findMany({ where: { userId }, select: { provider: true } });
  const linked = new Set(accounts.map((a) => a.provider));
  return configuredOAuthProviders().filter((p) => linked.has(p));
}

/** Removes a connected provider, unless it is the account's last way to sign in. */
export async function disconnectProvider(userId: string, provider: string): Promise<ServiceResult> {
  const result = await prisma.$transaction(async (tx) => {
    // Locks the user row, so two disconnects can't both pass the check below.
    const [user] = await tx.$queryRaw<{ hasPassword: boolean }[]>`
      SELECT "passwordHash" IS NOT NULL AS "hasPassword" FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
    if (!user) return "MISSING" as const;
    const accounts = await tx.account.findMany({ where: { userId }, select: { provider: true } });
    const removing = accounts.filter((a) => a.provider === provider).length;
    if (!removing) return "NOT_CONNECTED" as const;
    if (!user.hasPassword && accounts.length - removing === 0) return "LAST" as const;
    await tx.account.deleteMany({ where: { userId, provider } });
    return "DONE" as const;
  });

  switch (result) {
    case "MISSING":
      return fail("FORBIDDEN", "Not authenticated.");
    case "NOT_CONNECTED":
      return fail("NOT_FOUND", `${providerLabel(provider)} isn't connected to your account.`);
    case "LAST":
      return fail("CONFLICT", `${providerLabel(provider)} is your only way to sign in. Set a password first.`);
    case "DONE":
      await notify(userId, "removed", provider);
      return ok(`${providerLabel(provider)} disconnected.`);
  }
}

/** Gives an account that signs in only with a provider a password too. */
export async function addPassword(userId: string, input: { password: unknown; confirm: unknown }): Promise<ServiceResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, username: true, email: true, name: true },
  });
  if (!user) return fail("FORBIDDEN", "Not authenticated.");
  if (user.passwordHash) return fail("CONFLICT", "Your account already has a password. Change it instead.");

  // The same rules as choosing a password at sign-up.
  const validated = ResetPasswordSchema(AUTH_LIMITS.passwordMin).safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check your new password.");
  const weak = passwordStrengthError(validated.data.password, [user.username, user.email, user.name]);
  if (weak) return fail("INVALID", weak);

  const passwordHash = await bcrypt.hash(validated.data.password, BCRYPT_ROUNDS);
  // Only if still without one: two tabs can't both set it.
  const { count } = await prisma.user.updateMany({
    where: { id: userId, passwordHash: null },
    data: { passwordHash, mustSetPassword: false },
  });
  if (!count) return fail("CONFLICT", "Your account already has a password. Change it instead.");
  await notify(userId, "added", "credentials");
  return ok("Password set. You can now sign in with your email or username and this password.");
}

/** Auth.js error code for a provider sign-in that belongs to no account (#274). */
export const OAUTH_NOT_LINKED = "OAuthNotLinked";
export const OAUTH_NOT_LINKED_MESSAGE =
  "No AreSocial account is linked to this account. Sign up with your university email, then connect it in Settings.";

/** The browser's session ended before the provider sent the person back (#392). */
export const SESSION_ENDED = "SessionEnded";
export const SESSION_ENDED_MESSAGE = "You had been signed out, so that didn't go through. Log in and try again.";

/** A sign-in with an unconnected provider that didn't start with the password in Settings (#392). */
export const CONNECT_NOT_CONFIRMED = "ConnectNotConfirmed";

// ─── Connecting (#392) ───────────────────────────────────────────────────────

const CONNECT_PROOF_TTL_MS = AUTH_LIMITS.connectProofTtlMinutes * 60_000;

/** Who is connecting what: a proof counts only for exactly this. */
type Connecting = { userId: string; sid: string; provider: string };

function signConnect({ userId, sid, provider }: Connecting, issuedAt: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`connect-provider:${userId}:${sid}:${provider}:${issuedAt}`).digest("base64url");
}

/**
 * Checks the owner's password (and code), and gives the proof that the
 * browser carries through the provider's sign-in. Anyone can start that
 * sign-in at /api/auth/signin/*, so Auth.js's callback asks for the proof
 * instead of trusting that Settings started it.
 */
export async function startConnect(
  connecting: Connecting,
  input: unknown,
  now = Date.now()
): Promise<ServiceResult<{ proof: string }>> {
  const proven = await confirmIdentity(connecting.userId, input, new Date(now));
  if (!proven.ok) return proven;
  return ok("", { proof: `${now}.${signConnect(connecting, now)}` });
}

export function isConnectProof(connecting: Connecting, proof: unknown, now = Date.now()): boolean {
  if (typeof proof !== "string") return false;
  const [t, mac] = proof.split(".");
  const issuedAt = Number(t);
  if (!Number.isInteger(issuedAt) || !mac) return false;
  if (now - issuedAt > CONNECT_PROOF_TTL_MS || issuedAt > now + 60_000) return false;
  const expected = Buffer.from(signConnect(connecting, issuedAt));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Whether this browser may link `provider` to `userId` right now. */
export function mayConnect(session: BrowserSession, account: { userId: string; provider: string }, proof: unknown): boolean {
  return (
    session.status === "active" &&
    session.userId === account.userId &&
    isConnectProof({ ...account, sid: session.sid }, proof)
  );
}

/**
 * Providers never create accounts (#274). A provider sign-in goes ahead
 * when that provider account is already linked to an AreSocial account, or
 * when an active session is connecting it from Settings (#392). Otherwise
 * this returns the error code for /login, and nothing is created or linked.
 */
export async function providerSignInError(input: {
  provider: string;
  providerAccountId: string;
  session: BrowserSession;
  connectProof: unknown;
}): Promise<string | null> {
  const { provider, providerAccountId, session } = input;
  const linked = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    select: { userId: true },
  });
  if (linked) {
    // Auth.js would take the ended cookie for a signed-in user and refuse
    // the sign-in as someone else's; the caller clears it, so a retry works.
    return session.status === "ended" && session.userId !== linked.userId ? SESSION_ENDED : null;
  }
  if (session.status === "ended") return SESSION_ENDED;
  if (session.status !== "active") return OAUTH_NOT_LINKED;
  return mayConnect(session, { userId: session.userId, provider }, input.connectProof) ? null : CONNECT_NOT_CONFIRMED;
}
