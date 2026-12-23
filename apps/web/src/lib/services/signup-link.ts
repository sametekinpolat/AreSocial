import { SIGN_UP_LINK_TEXT, type SignUpLinkDetails } from "@aresocial/shared/email-links";
import { prisma } from "@/lib/prisma";
import { hashEmailToken } from "@/lib/tokens";
import { unverifiedSignUp } from "@/lib/services/account";
import { verifyPasswordLogin } from "@/lib/services/login";
import { markSignUpProven } from "@/lib/services/membership";
import { fail, guard, ok, type ServiceResult } from "@/lib/services/result";
import { matchesSignupProof, proofIdentifier } from "@/lib/services/signup-proof";

/**
 * The emailed sign-up link (`/verify?token=`, #397). Opening it only shows
 * which account it is for. Verifying needs the link and something only the
 * person who signed up has: this browser's or phone's proof (#155, see
 * signup-proof.ts), or the account's password. Whoever holds the link can
 * also refuse the sign-up.
 *
 * A link is kept until it expires, so opening it again after verifying says
 * so. It can't do anything to a verified account.
 */

const MISSING_LINK = "Invalid or missing verification token.";
const BAD_LINK = "This link has already been used or has expired. Try logging in.";
const EXPIRED_LINK = "This link has expired. Log in to request a new one.";

/** The account a sign-up link belongs to, if the link is current. */
async function findSignUp(token: string | undefined) {
  if (!token) return fail("INVALID", MISSING_LINK);

  // Only the hash is stored (#213).
  const row = await prisma.verificationToken.findUnique({ where: { token: hashEmailToken(token) } });
  if (!row) return fail("INVALID", BAD_LINK);
  if (row.expires.getTime() < Date.now()) return fail("INVALID", EXPIRED_LINK);

  // Other kinds of token have a prefix before the address, so they match no account.
  const user = await prisma.user.findFirst({
    where: { email: row.identifier },
    select: { id: true, username: true, emailVerified: true },
  });
  return user ? ok("", { user, email: row.identifier }) : fail("INVALID", BAD_LINK);
}

/** What the link is for, without changing anything: mail scanners open links. */
export async function checkSignUpLink(token: string | undefined, proof?: string): Promise<ServiceResult<SignUpLinkDetails>> {
  const target = await findSignUp(token);
  if (!target.ok) return target;
  const { user, email } = target.data;
  return ok("", {
    username: user.username,
    verified: user.emailVerified !== null,
    sameDevice: await matchesSignupProof(email, proof),
  });
}

/**
 * Verifies the account with the link and its password. It doesn't sign in:
 * the caller does that next, the normal way, with the returned address.
 * Wrong passwords count towards the account's login limit; the per-IP limit
 * stays with the callers, like in `verifyPasswordLogin`.
 */
export async function verifySignUpWithPassword(
  token: string | undefined,
  password: string
): Promise<ServiceResult<{ email: string }>> {
  const target = await findSignUp(token);
  if (!target.ok) return target;
  const { user, email } = target.data;
  if (user.emailVerified) return ok(SIGN_UP_LINK_TEXT.alreadyVerified, { email });

  const login = await verifyPasswordLogin(email, password);
  if (!login.ok) {
    return login.reason === "RATE_LIMITED"
      ? fail("RATE_LIMITED", "Too many failed sign-ins for this account. Please try again later.")
      : fail("FORBIDDEN", SIGN_UP_LINK_TEXT.wrongPassword);
  }
  // Another sign-up took the address in between: the password was for that one.
  if (login.account.id !== user.id) return fail("INVALID", BAD_LINK);

  return guard("verifySignUpWithPassword", "Couldn't verify your email. Please try again.", async () => {
    const now = new Date();
    const verified = await prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id: user.id, email }, data: { emailVerified: now } });
      if (count === 1) await markSignUpProven(tx, user.id, now);
      return count === 1;
    });
    // Refused or replaced in the meantime.
    if (!verified) return fail("INVALID", BAD_LINK);
    return ok(SIGN_UP_LINK_TEXT.verified, { email });
  });
}

/**
 * "I didn't sign up": deletes the unverified sign-up behind the link, which
 * frees its address and username. Never touches a verified account.
 */
export async function refuseSignUp(token: string | undefined): Promise<ServiceResult> {
  const target = await findSignUp(token);
  if (!target.ok) return target;
  const { user, email } = target.data;

  return guard("refuseSignUp", "Couldn't cancel the sign-up. Please try again.", async () => {
    const deleted = await prisma.$transaction(async (tx) => {
      const { count } = await tx.user.deleteMany({ where: { id: user.id, email, ...unverifiedSignUp } });
      if (count === 1) await tx.verificationToken.deleteMany({ where: { identifier: { in: [email, proofIdentifier(email)] } } });
      return count === 1;
    });
    return deleted ? ok(SIGN_UP_LINK_TEXT.refused) : fail("CONFLICT", SIGN_UP_LINK_TEXT.cannotRefuse);
  });
}
