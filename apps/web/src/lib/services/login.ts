import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clearRateLimit, isRateLimited, loginAccountRateLimit, recordRateLimitHit } from "@/lib/rate-limit";
import { BCRYPT_ROUNDS } from "@/lib/services/account";

/**
 * Password sign-in, shared by the web (Auth.js `authorize`) and the mobile
 * API (#160), so both get the same protections:
 *
 * - **No timing hint about which accounts exist.** bcrypt runs whether or
 *   not the identifier matches an account (against a throwaway hash when it
 *   doesn't), so "no such account" takes as long as "wrong password".
 * - **Per-account limit** (`loginAccountRateLimit`): failures count against
 *   the account, or against the identifier when no account matches, so the
 *   limit behaves the same for real and made-up accounts. A success clears it.
 *
 * Per-IP limits stay with the callers, which know the request.
 * Email verification and onboarding are the callers' business too: the
 * account is returned once the password is right.
 */

export type LoginAccount = {
  id: string;
  name: string | null;
  email: string | null;
  username: string | null;
  emailVerified: Date | null;
  mustSetPassword: boolean;
  mustChooseUsername: boolean;
  sessionVersion: number;
};

export type PasswordLoginResult =
  | { ok: true; account: LoginAccount }
  | { ok: false; reason: "INVALID" | "RATE_LIMITED" };

/**
 * The hash of a random value nobody ever sees, so no password matches it.
 * A real bcrypt hash, because a marker would be refused faster than a wrong
 * password and so say something about the account.
 */
export const unmatchablePasswordHash = () => bcrypt.hash(randomBytes(32).toString("hex"), BCRYPT_ROUNDS);

/** Compared against when no account matches. Started at import so the first such login isn't slower. */
const throwawayHash = unmatchablePasswordHash();

const accountLimitKey = (userId: string) => `user:${userId}`;

/** Forgets an account's failed sign-ins, once a new password makes them irrelevant (#396). */
export const clearFailedLogins = (userId: string) => clearRateLimit(loginAccountRateLimit, accountLimitKey(userId));

export async function verifyPasswordLogin(identifier: string, password: string): Promise<PasswordLoginResult> {
  // citext: email and username match in any case.
  const found = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { username: identifier }] },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      emailVerified: true,
      mustSetPassword: true,
      mustChooseUsername: true,
      sessionVersion: true,
      passwordHash: true,
    },
  });

  const limitKey = found ? accountLimitKey(found.id) : `unknown:${identifier.toLowerCase()}`;
  if (await isRateLimited(loginAccountRateLimit, limitKey)) return { ok: false, reason: "RATE_LIMITED" };

  // Always one bcrypt comparison, account or not (accounts without a password included).
  const valid = await bcrypt.compare(password, found?.passwordHash ?? (await throwawayHash));
  if (!found?.passwordHash || !valid) {
    await recordRateLimitHit(loginAccountRateLimit, limitKey);
    return { ok: false, reason: "INVALID" };
  }

  await clearRateLimit(loginAccountRateLimit, limitKey);
  const { id, name, email, username, emailVerified, mustSetPassword, mustChooseUsername, sessionVersion } = found;
  return {
    ok: true,
    account: { id, name, email, username, emailVerified, mustSetPassword, mustChooseUsername, sessionVersion },
  };
}
