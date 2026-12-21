import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendSignInMethodEmail } from "@/lib/mail";
import { configuredOAuthProviders, providerLabel, type OAuthProvider } from "@/lib/auth-providers";
import { BCRYPT_ROUNDS } from "@/lib/services/account";
import { fail, invalid, ok, type ServiceResult } from "@/lib/services/result";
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

/**
 * Providers never create accounts (#274). A provider sign-in goes ahead
 * when that provider account is already linked to an AreSocial account,
 * or when someone is signed in (Settings → Sign-in methods links it to
 * them). Otherwise it is refused with OAUTH_NOT_LINKED, and nothing is
 * created.
 */
export async function providerSignInAllowed(input: {
  provider: string;
  providerAccountId: string;
  signedInUserId: string | null;
}): Promise<boolean> {
  if (input.signedInUserId) return true;
  const linked = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: input.provider, providerAccountId: input.providerAccountId } },
    select: { userId: true },
  });
  return Boolean(linked);
}
