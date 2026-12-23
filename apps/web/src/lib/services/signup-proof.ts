import { markSignUpProven } from "@/lib/services/membership";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { hashEmailToken, newEmailToken, VERIFICATION_TTL_MS } from "@/lib/tokens";
import type { LoginAccount } from "@/lib/services/login";

/**
 * Continue into the app after verifying email (#155).
 *
 * The emailed link alone must never sign anyone in: it can be forwarded,
 * opened on another device, or opened by a mail scanner. So registering on
 * the web also leaves a "same browser" proof: a random value in an HttpOnly
 * cookie, whose SHA-256 hash is stored in VerificationToken under
 * `signup-proof:<email>`. Opening the link in that browser (link + cookie)
 * verifies the email and signs in. Anywhere else, the link only verifies the
 * email, as before.
 *
 * While a proof is waiting, opening the link without the cookie keeps the
 * emailed token (until it expires), so a scanner that opens the link first
 * doesn't spend the human's click. Both rows are deleted on sign-in.
 */

export const SIGNUP_PROOF_COOKIE = "aresocial-signup-proof";

/** How long the cookie and its stored hash last: as long as the link. */
export const SIGNUP_PROOF_TTL_MS = VERIFICATION_TTL_MS;

export const proofIdentifier = (email: string) => `signup-proof:${email}`;

/** A new random proof for the cookie. */
export const newSignupProof = newEmailToken;

/** Cookie options: only sent to /verify (not /verify-email), never readable by scripts. */
export const signupProofCookie = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/verify",
  maxAge: Math.floor(SIGNUP_PROOF_TTL_MS / 1000),
});

/** Stores the proof's hash for `email`, replacing any earlier one. */
export async function storeSignupProof(tx: Prisma.TransactionClient, email: string, proof: string, now = Date.now()) {
  await tx.verificationToken.deleteMany({ where: { identifier: proofIdentifier(email) } });
  await tx.verificationToken.create({
    data: { identifier: proofIdentifier(email), token: hashEmailToken(proof), expires: new Date(now + SIGNUP_PROOF_TTL_MS) },
  });
}

/** True while a browser that registered `email` can still continue straight in. */
export async function hasSignupProof(email: string, now = new Date()) {
  const row = await prisma.verificationToken.findFirst({
    where: { identifier: proofIdentifier(email), expires: { gte: now } },
    select: { token: true },
  });
  return row !== null;
}

type ContinueAccount = Omit<LoginAccount, "emailVerified">;

/**
 * Verifies the email and returns the account to sign in, if `token` (from the
 * link) and `proof` (from the cookie) belong to the same sign-up and neither
 * has expired. Both are spent, so this works once. Null otherwise.
 */
export async function signInAfterVerification(token: unknown, proof: unknown, now = new Date()): Promise<ContinueAccount | null> {
  if (typeof token !== "string" || typeof proof !== "string" || !token || !proof) return null;

  const tokenHash = hashEmailToken(token);
  const proofHash = hashEmailToken(proof);
  const [link, browser] = await Promise.all([
    prisma.verificationToken.findUnique({ where: { token: tokenHash } }),
    prisma.verificationToken.findUnique({ where: { token: proofHash } }),
  ]);
  if (!link || !browser || link.expires < now || browser.expires < now) return null;
  if (browser.identifier !== proofIdentifier(link.identifier)) return null;

  const user = await prisma.user.findFirst({
    where: { email: link.identifier },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      emailVerified: true,
      mustSetPassword: true,
      mustChooseUsername: true,
      sessionVersion: true,
    },
  });
  if (!user) return null;

  const spent = await prisma.$transaction(async (tx) => {
    // Two clicks racing: only the one that deletes the proof signs in.
    const { count } = await tx.verificationToken.deleteMany({ where: { token: proofHash } });
    if (count !== 1) return false;
    await tx.verificationToken.deleteMany({ where: { token: tokenHash } });
    if (!user.emailVerified) {
      await tx.user.update({ where: { id: user.id }, data: { emailVerified: now } });
      await markSignUpProven(tx, user.id, now);
    }
    return true;
  });
  if (!spent) return null;

  const { id, name, email, username, mustSetPassword, mustChooseUsername, sessionVersion } = user;
  return { id, name, email, username, mustSetPassword, mustChooseUsername, sessionVersion };
}

/** What a waiting "check your email" page learns from its proof (#306). */
export type SignupProofStatus = { status: "pending" } | { status: "verified"; email: string };

const PENDING: SignupProofStatus = { status: "pending" };

/**
 * Whether the sign-up that `proof` belongs to has verified its email, so the
 * waiting page can move on (#306). Only the holder of the proof learns
 * anything: a missing, wrong or expired proof answers `pending`, exactly
 * like a sign-up still waiting, so this can't be used to find out whether
 * an address is registered or verified. Read-only: nothing is spent.
 */
export async function signupProofStatus(proof: unknown, now = new Date()): Promise<SignupProofStatus> {
  if (typeof proof !== "string" || !proof || proof.length > 200) return PENDING;
  const row = await prisma.verificationToken.findUnique({
    where: { token: hashEmailToken(proof) },
    select: { identifier: true, expires: true },
  });
  const prefix = proofIdentifier("");
  if (!row || row.expires < now || !row.identifier.startsWith(prefix)) return PENDING;

  const email = row.identifier.slice(prefix.length);
  const user = await prisma.user.findFirst({ where: { email }, select: { email: true, emailVerified: true } });
  return user?.emailVerified && user.email ? { status: "verified", email: user.email } : PENDING;
}
